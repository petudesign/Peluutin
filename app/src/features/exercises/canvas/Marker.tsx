import { type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type ExercisePlayerFocus,
  getExerciseMarkerColor,
  type ExerciseMarker,
  type ExerciseView,
} from "../exerciseTypes";
import { FigureMotion, FigureOutfit, PlayerFigure } from "./PlayerFigure";
import { GOAL_DIMENSIONS, Goal } from "./football";
import { BallComponent } from "./primitives";
import { textureFor } from "./textures";

export function Marker({
  marker,
  Ball,
  ballSize,
  scale,
  figureHeight,
  outfit,
  focus,
  handPoses,
  animatedPosition,
  selected,
  theme,
  view,
  showName,
  labelScale = 1,
  interactive = true,
  onPointerDown,
}: {
  marker: ExerciseMarker;
  Ball: BallComponent;
  ballSize: number | null;
  scale: number;
  figureHeight: number;
  outfit: FigureOutfit;
  focus?: ExercisePlayerFocus;
  handPoses: boolean;
  animatedPosition?: THREE.Vector3;
  selected: boolean;
  theme: "light" | "dark";
  view: ExerciseView;
  showName: boolean;
  labelScale?: number;
  interactive?: boolean;
  onPointerDown: (id: string, additive: boolean) => void;
}) {
  const texture = useMemo(
    () => textureFor(marker.kind === "ball" ? "Pallo" : marker.name, view === "2d" ? 42 : 34, theme),
    [marker, theme, view],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const color = getExerciseMarkerColor(marker, theme),
    ringColor = marker.team === "red" ? "#d6dde0" : "#f2f6f7";
  const showFigure = marker.kind === "player" && view === "3d";
  // In 3D the figure is the player and stands on the floor; the disc is only drawn in 2D.
  const isEquipment = marker.kind !== "player" && marker.kind !== "ball",
    baseY = isEquipment || showFigure ? 0.02 : 0.11;
  const goalRadius = GOAL_DIMENSIONS[marker.goalSize ?? "youth"].width / 2;
  const selectionRadius =
    marker.kind === "player"
      ? [0.26, 0.31]
      : marker.kind === "bench" || marker.kind === "ladder"
        ? [0.62, 0.69]
        : marker.kind === "dummy" || marker.kind === "tall-cone"
          ? [0.2, 0.25]
          : marker.kind === "goal"
            ? [goalRadius + 0.08, goalRadius + 0.14]
            : [0.14, 0.19];
  // While moving the figure strides and faces where it is going; otherwise it looks where the focus rule says.
  const motion = useRef<FigureMotion>({ heading: 0, phase: 0, moving: false }),
    lastPosition = useRef<THREE.Vector3 | null>(null);
  useEffect(() => {
    const state = motion.current,
      previous = lastPosition.current,
      position = animatedPosition ?? new THREE.Vector3(marker.x, 0, marker.z);
    lastPosition.current = animatedPosition?.clone() ?? null;
    const dx = previous && animatedPosition ? animatedPosition.x - previous.x : 0,
      dz = previous && animatedPosition ? animatedPosition.z - previous.z : 0,
      step = Math.hypot(dx, dz);
    state.moving = step > 0.0005;
    if (state.moving) {
      state.heading = Math.atan2(dx, dz);
      state.phase += (step / (0.42 * figureHeight * scale)) * Math.PI;
      return;
    }
    if (focus?.heading !== undefined) state.heading = focus.heading;
    else if (focus?.target) state.heading = Math.atan2(focus.target.x - position.x, focus.target.z - position.z);
  }, [animatedPosition, focus, figureHeight, marker.x, marker.z, scale]);
  const pose = handPoses ? (focus?.pose ?? null) : null;
  const nameY =
    marker.kind === "dummy" && view === "3d"
      ? 0.82
      : showFigure
        ? figureHeight + 0.2
        : marker.kind === "player"
          ? 0.31
          : 0.24;
  const nameZ = view === "2d" && marker.kind === "dummy" ? -0.3 : view === "2d" && marker.kind !== "player" ? -0.2 : 0;
  const spriteScale = (view === "2d" ? [1.52, 0.42, 1] : [1.35, 0.37, 1]).map((value) => value * labelScale) as [
    number,
    number,
    number,
  ];
  return (
    <group
      position={[animatedPosition?.x ?? marker.x, baseY, animatedPosition?.z ?? marker.z]}
      scale={scale}
      onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        if (!interactive) return;
        event.stopPropagation();
        onPointerDown(marker.id, event.shiftKey);
      }}
    >
      {marker.kind === "ball" && <Ball radius={ballSize ? ballSize / scale : 0.1} castShadow={view === "3d"} />}
      {marker.kind === "player" && !showFigure && (
        <>
          <mesh castShadow={view === "3d"}>
            <cylinderGeometry args={[0.19, 0.19, 0.12, 32]} />
            <meshStandardMaterial
              color={color}
              roughness={0.4}
              emissive={selected ? color : "#000"}
              emissiveIntensity={selected ? 0.35 : 0}
            />
          </mesh>
          <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.14, 0.18, 32]} />
            <meshBasicMaterial color={ringColor} />
          </mesh>
        </>
      )}
      {showFigure && (
        <PlayerFigure
          height={figureHeight}
          color={color}
          number={marker.number}
          outfit={outfit}
          motion={motion}
          pose={pose}
          passStyle={focus?.passStyle}
          shotStyle={focus?.shotStyle}
          poseProgress={focus?.poseProgress}
          releaseAt={focus?.releaseAt}
          holding={handPoses && Boolean(focus?.holding)}
          Ball={Ball}
          ballRadius={(ballSize ?? 0.13 * scale) / scale}
          selected={selected}
        />
      )}
      {marker.kind === "cone" && (
        <group>
          <mesh position={[0, 0.016, 0]}>
            <cylinderGeometry args={[0.11, 0.13, 0.032, 24]} />
            <meshStandardMaterial color={color} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.034, 0]}>
            <torusGeometry args={[0.065, 0.012, 8, 24]} />
            <meshStandardMaterial color="#ffad55" roughness={0.55} />
          </mesh>
        </group>
      )}
      {marker.kind === "tall-cone" && (
        <group>
          <mesh position={[0, 0.14, 0]} castShadow={view === "3d"}>
            <coneGeometry args={[0.13, 0.28, 24]} />
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.036, 24]} />
            <meshStandardMaterial color="#c94f17" roughness={0.65} />
          </mesh>
        </group>
      )}
      {marker.kind === "bench" && (
        <group rotation={[0, THREE.MathUtils.degToRad(marker.rotation ?? 0), 0]}>
          <mesh position={[0, 0.16, 0]} castShadow={view === "3d"}>
            <boxGeometry args={[1.1, 0.13, 0.28]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
          {[-0.38, 0.38].map((x) => (
            <mesh key={x} position={[x, 0.07, 0]}>
              <boxGeometry args={[0.09, 0.14, 0.22]} />
              <meshStandardMaterial color="#52636b" roughness={0.8} />
            </mesh>
          ))}
        </group>
      )}
      {marker.kind === "ladder" && (
        <group rotation={[0, THREE.MathUtils.degToRad(marker.rotation ?? 0), 0]}>
          {[-0.22, 0.22].map((z) => (
            <mesh key={z} position={[0, 0.018, z]}>
              <boxGeometry args={[1.2, 0.025, 0.035]} />
              <meshStandardMaterial color={color} roughness={0.65} />
            </mesh>
          ))}
          {[-0.48, -0.24, 0, 0.24, 0.48].map((x) => (
            <mesh key={x} position={[x, 0.02, 0]}>
              <boxGeometry args={[0.035, 0.028, 0.44]} />
              <meshStandardMaterial color={color} roughness={0.65} />
            </mesh>
          ))}
        </group>
      )}
      {marker.kind === "dummy" && (
        <group rotation={[0, THREE.MathUtils.degToRad(marker.rotation ?? 0), 0]}>
          {view === "2d" ? (
            <group>
              <mesh position={[0, 0.032, 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.34, 0.14]} />
                <meshBasicMaterial color="#26343a" />
              </mesh>
              <mesh position={[0, 0.036, 0.01]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.29, 0.09]} />
                <meshBasicMaterial color={color} />
              </mesh>
              <mesh position={[0, 0.041, -0.145]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.09, 24]} />
                <meshBasicMaterial color="#26343a" />
              </mesh>
              <mesh position={[0, 0.045, -0.145]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.065, 24]} />
                <meshBasicMaterial color={color} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.045, 0]}>
                <boxGeometry args={[0.31, 0.06, 0.09]} />
                <meshStandardMaterial color="#26343a" roughness={0.7} />
              </mesh>
              {[-0.085, 0.085].map((x) => (
                <mesh key={x} position={[x, 0.235, 0]}>
                  <cylinderGeometry args={[0.014, 0.014, 0.34, 10]} />
                  <meshStandardMaterial color={color} roughness={0.5} />
                </mesh>
              ))}
              <mesh position={[0, 0.43, 0]}>
                <boxGeometry args={[0.27, 0.28, 0.05]} />
                <meshStandardMaterial
                  color={color}
                  roughness={0.5}
                  emissive={selected ? "#526600" : "#000"}
                  emissiveIntensity={selected ? 0.3 : 0}
                />
              </mesh>
              <mesh position={[0, 0.65, 0]}>
                <torusGeometry args={[0.095, 0.02, 10, 24]} />
                <meshStandardMaterial color={color} roughness={0.5} />
              </mesh>
            </group>
          )}
        </group>
      )}
      {marker.kind === "goal" && (
        <group rotation={[0, THREE.MathUtils.degToRad(marker.rotation ?? 0), 0]}>
          <Goal x={0} flip size={marker.goalSize ?? "youth"} />
        </group>
      )}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[selectionRadius[0], selectionRadius[1], 36]} />
          <meshBasicMaterial color="#f3a712" />
        </mesh>
      )}
      {showName && (
        <sprite position={[0, nameY, nameZ]} scale={spriteScale}>
          <spriteMaterial map={texture} transparent depthTest={false} />
        </sprite>
      )}
    </group>
  );
}
