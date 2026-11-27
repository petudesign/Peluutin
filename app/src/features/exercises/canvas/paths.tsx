import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type ExerciseShotStyle,
  getExercisePathColor,
  getExerciseTimelineProgressAt,
  type ExerciseMarker,
  type ExercisePath,
  type ExerciseTimelineEntry,
  type ExerciseView,
} from "../exerciseTypes";
import { BallComponent } from "./primitives";

export type PathTarget = { x: number; z: number; kind: ExerciseMarker["kind"] | "point" };
export function createPathCurve(path: ExercisePath, from: ExerciseMarker, to: PathTarget, inset = true) {
  const direction = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
  const fromRadius = inset ? (from.kind === "ball" ? 0.18 : 0.25) : 0,
    toRadius = inset ? (to.kind === "ball" ? 0.18 : to.kind === "point" ? 0 : 0.25) : 0;
  const start = new THREE.Vector3(from.x, 0.075, from.z).addScaledVector(direction, fromRadius),
    end = new THREE.Vector3(to.x, 0.075, to.z).addScaledVector(direction, -toRadius);
  if (Math.abs(path.curve ?? 0) < 0.01) return new THREE.LineCurve3(start, end);
  const midpoint = start.clone().lerp(end, 0.5),
    perpendicular = new THREE.Vector3(-direction.z, 0, direction.x);
  return new THREE.QuadraticBezierCurve3(
    start,
    midpoint.addScaledVector(perpendicular, start.distanceTo(end) * (path.curve ?? 0) * 0.38),
    end,
  );
}

export function PathStroke({
  curve,
  radius,
  color,
  dashed = false,
  opacity = 0.98,
}: {
  curve: THREE.Curve<THREE.Vector3>;
  radius: number;
  color: string;
  dashed?: boolean;
  opacity?: number;
}) {
  if (!dashed)
    return (
      <mesh>
        <tubeGeometry args={[curve, 36, radius, 8, false]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} />
      </mesh>
    );
  const count = Math.max(2, Math.ceil(curve.getLength() / 0.3));
  return (
    <group>
      {Array.from({ length: count }, (_, index) => {
        const from = index / count,
          to = Math.min(1, from + 0.58 / count),
          segment = new THREE.LineCurve3(curve.getPoint(from), curve.getPoint(to));
        return (
          <mesh key={index}>
            <tubeGeometry args={[segment, 3, radius, 8, false]} />
            <meshBasicMaterial color={color} transparent opacity={opacity} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Heights a ball is carried at in scene units, for sports where it is played with the hands rather than along the ground. */
export interface BallHeights {
  pass: number;
}

/** Heights of a lob in scene units: where it is thrown and caught, and how far it rises above that line at the least and per unit of pass length. */
export interface LobArc {
  release: number;
  catch: number;
  minLift: number;
  liftPerUnit: number;
}

/** The flight of a lob from the passer to the receiver. */
export function createLobCurve(start: THREE.Vector3, end: THREE.Vector3, arc: LobArc) {
  const lift = Math.max(arc.minLift, Math.hypot(end.x - start.x, end.z - start.z) * arc.liftPerUnit);
  return new THREE.CatmullRomCurve3(
    Array.from({ length: 25 }, (_, index) => {
      const t = index / 24;
      return new THREE.Vector3(
        start.x + (end.x - start.x) * t,
        arc.release + (arc.catch - arc.release) * t + 4 * lift * t * (1 - t),
        start.z + (end.z - start.z) * t,
      );
    }),
  );
}

// A bounce pass hits the floor about two thirds of the way and comes up to the receiver's waist.
export const BOUNCE_POINT = 0.62;

/** Heights of a jump shot in scene units: where the ball leaves the hands, where the rim is, and how far above the rim it must at least rise. */
export interface ShotArc {
  release: number;
  rim: number;
  clearance: number;
}

// Shots come down into the rim at about 45°, so the arc rises higher the further out the shot is taken.
export const SHOT_ENTRY_SLOPE = Math.tan(THREE.MathUtils.degToRad(45));

/** How much the arc bulges above the straight line from release to rim, for a shot of this length. */
export function getShotLift(arc: ShotArc, distance: number) {
  const average = (arc.release + arc.rim) / 2;
  return Math.max(arc.rim + arc.clearance - average, (distance * SHOT_ENTRY_SLOPE + arc.rim - arc.release) / 4);
}

// The ball spends most of the shot in flight and the rest dropping through the net to the floor.
export const SHOT_FLIGHT_SHARE = 0.82;

/** Where a shot into the basket is at a point in its playback, and how high it is relative to the arc's peak. */
export function getHoopShotPoint(
  start: THREE.Vector3,
  hoop: { x: number; z: number },
  arc: ShotArc,
  ballRadius: number,
  progress: number,
) {
  const lift = getShotLift(arc, Math.hypot(hoop.x - start.x, hoop.z - start.z)),
    peak = Math.max(0.1, Math.max(arc.rim, (arc.release + arc.rim) / 2 + lift) - arc.release);
  if (progress < SHOT_FLIGHT_SHARE) {
    const t = progress / SHOT_FLIGHT_SHARE;
    const y = arc.release + (arc.rim - arc.release) * t + 4 * lift * t * (1 - t);
    return {
      point: new THREE.Vector3(start.x + (hoop.x - start.x) * t, y, start.z + (hoop.z - start.z) * t),
      height: (y - arc.release) / peak,
    };
  }
  const drop = (progress - SHOT_FLIGHT_SHARE) / (1 - SHOT_FLIGHT_SHARE),
    y = arc.rim - (arc.rim - ballRadius) * drop * drop;
  return { point: new THREE.Vector3(hoop.x, y, hoop.z), height: (y - arc.release) / peak };
}

/** A pulsing ring around a rim that marks it as something to shoot at, with a generous hit area around it. */
export function HoopTarget({
  hoop,
  rim,
  onPointerDown,
}: {
  hoop: { x: number; z: number };
  rim: number;
  onPointerDown: () => void;
}) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    ring.current?.scale.setScalar(1 + 0.12 * Math.sin(clock.elapsedTime * 4));
  });
  return (
    <group position={[hoop.x, rim + 0.02, hoop.z]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <ringGeometry args={[0.3, 0.4, 40]} />
        <meshBasicMaterial
          color={SHOT_TARGET_COLOR}
          transparent
          opacity={0.95}
          depthTest={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onPointerDown();
        }}
      >
        <sphereGeometry args={[0.6, 16, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

export const SHOT_TARGET_COLOR = "#ff766c";

/** The flight of a shot into the basket, from the release above the shooter to the rim. */
export function createHoopShotCurve(start: THREE.Vector3, hoop: { x: number; z: number }, arc: ShotArc) {
  return new THREE.CatmullRomCurve3(
    Array.from(
      { length: 25 },
      (_, index) => getHoopShotPoint(start, hoop, arc, 0, (SHOT_FLIGHT_SHARE * index) / 24).point,
    ),
  );
}

export function AnimatedPath({
  path,
  Ball,
  ballScale,
  ballSize,
  shotArcs,
  ballHeights,
  lob,
  view,
  from,
  to,
  theme,
  playbackPositionMs,
  showPlaybackFrame,
  timelineEntry,
  timelineTotalMs,
  selected,
  erase,
  interactive,
  onSelect,
}: {
  path: ExercisePath;
  Ball: BallComponent;
  ballScale: number;
  ballSize: number | null;
  lob: LobArc;
  shotArcs: Record<ExerciseShotStyle, ShotArc> | null;
  ballHeights: BallHeights | null;
  view: ExerciseView;
  from: ExerciseMarker;
  to: PathTarget;
  theme: "light" | "dark";
  playbackPositionMs: number;
  showPlaybackFrame: boolean;
  timelineEntry: ExerciseTimelineEntry;
  timelineTotalMs: number;
  selected: boolean;
  erase: boolean;
  interactive: boolean;
  onSelect: (id: string) => void;
}) {
  const pulse = useRef<THREE.Group | null>(null);
  const hoopShot = path.kind === "shot" && to.kind === "point" && shotArcs ? shotArcs[path.shotStyle ?? "jump"] : null;
  const groundCurve = useMemo<THREE.Curve<THREE.Vector3>>(() => createPathCurve(path, from, to), [from, path, to]);
  // A shot at the basket is drawn along its flight; a line along the floor would read as a pass to under the basket.
  const lobbed = path.kind === "pass" && path.passStyle === "lob",
    bounced = path.kind === "pass" && path.passStyle === "bounce";
  // Shots at the basket and lobs are drawn along their flight; everything else along the floor.
  const curve = useMemo<THREE.Curve<THREE.Vector3>>(
    () =>
      hoopShot
        ? createHoopShotCurve(groundCurve.getPoint(0), to, hoopShot)
        : // An alley-oop lob is caught in the air, at about rim height, by a receiver who has already taken off.
          lobbed
          ? createLobCurve(
              groundCurve.getPoint(0),
              groundCurve.getPoint(1),
              timelineEntry.alleyOop && shotArcs ? { ...lob, catch: shotArcs.dunk.rim + 0.1 } : lob,
            )
          : groundCurve,
    [groundCurve, hoopShot, lob, lobbed, shotArcs, timelineEntry.alleyOop, to],
  );
  const bouncePoint = useMemo(() => groundCurve.getPoint(BOUNCE_POINT), [groundCurve]);
  const movementCurve = useMemo<THREE.Curve<THREE.Vector3>>(
    () => createPathCurve(path, from, to, false),
    [from, path, to],
  );
  const color = getExercisePathColor(path.kind, theme);
  useFrame(() => {
    if (!pulse.current) return;
    const playback = getExerciseTimelineProgressAt(playbackPositionMs, timelineEntry, timelineTotalMs),
      active = showPlaybackFrame && playback.active;
    pulse.current.visible = active;
    if (!active) return;
    const animatedCurve = path.kind === "dribble" ? movementCurve : curve;
    if (hoopShot) {
      // Seen from above the arc has no height, so in 2D the ball grows towards the peak and shrinks as it drops through the net.
      const shot = getHoopShotPoint(groundCurve.getPoint(0), to, hoopShot, ballRadius, playback.progress);
      pulse.current.position.copy(shot.point);
      pulse.current.scale.setScalar(view === "2d" ? Math.max(0.6, 1 + 0.55 * shot.height) : 1);
      pulse.current.rotation.x = playback.progress * Math.PI * 3;
      return;
    }
    pulse.current.position.copy(animatedCurve.getPoint(playback.progress));
    // Played by hand, a pass flies at chest height with a slight lift and a dribble bounces between the floor and the hip.
    // Played by hand, a direct pass flies at chest height with a slight lift; a bounce pass drops to the floor and
    // comes up to the receiver's waist. A lob already carries its height in its curve.
    if (ballHeights && path.kind === "pass" && !lobbed) {
      const t = playback.progress;
      pulse.current.position.y = bounced
        ? t < BOUNCE_POINT
          ? ballHeights.pass + (ballRadius - ballHeights.pass) * (t / BOUNCE_POINT)
          : ballRadius + (ballHeights.pass * 0.75 - ballRadius) * ((t - BOUNCE_POINT) / (1 - BOUNCE_POINT))
        : ballHeights.pass + Math.sin(Math.PI * t) * 0.12;
    }
    if (lobbed && view === "2d") pulse.current.scale.setScalar(1 + 0.45 * Math.sin(Math.PI * playback.progress));
    if (path.kind === "pass" || path.kind === "shot") pulse.current.rotation.x = playback.progress * Math.PI * 4;
    else {
      const tangent = animatedCurve.getTangent(playback.progress);
      pulse.current.rotation.set(0, -Math.atan2(tangent.z, tangent.x), 0);
    }
  });
  const ballRadius = ballSize ?? 0.13 * ballScale,
    animatedBall = <Ball radius={ballRadius} />;
  const dashed = path.kind === "run" || path.kind === "dribble";
  return (
    <group
      onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        if (!interactive) return;
        event.stopPropagation();
        onSelect(path.id);
      }}
    >
      {selected && <PathStroke curve={curve} radius={0.075} color="#fff" dashed={dashed} opacity={0.7} />}
      <PathStroke curve={curve} radius={0.042} color={erase ? "#ff766c" : color} dashed={dashed} />
      {bounced && (
        <mesh position={[bouncePoint.x, 0.02, bouncePoint.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.07, 0.12, 24]} />
          <meshBasicMaterial color={erase ? "#ff766c" : color} />
        </mesh>
      )}
      <mesh>
        <tubeGeometry args={[curve, 20, 0.14, 6, false]} />
        <meshBasicMaterial transparent opacity={0.001} depthWrite={false} />
      </mesh>
      {path.kind !== "run" && !(path.kind === "dribble" && (from.kind === "ball" || ballHeights)) && (
        <group ref={pulse} visible={false}>
          {path.kind === "dribble" ? <group position={[0.23, 0.02, 0]}>{animatedBall}</group> : animatedBall}
        </group>
      )}
    </group>
  );
}
