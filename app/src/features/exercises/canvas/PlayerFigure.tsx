import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { type ExercisePassStyle, type ExerciseShotStyle, type ExercisePlayerPose } from "../exerciseTypes";
import { BallComponent } from "./primitives";

// Skin parts share one neutral tone so the figures read as game pieces rather than particular people.
export const FIGURE_SKIN = "#d9cdc1",
  FIGURE_HAIR = "#3b3430";

export type FigureOutfit = "football" | "basketball";
/** What a player is doing with the ball at this moment of playback; a pose raises or reaches the arms. */
export type FigurePose = ExercisePlayerPose;
/** Movement shared from the marker to its figure: which way it faces and how far into its stride it is. */
export interface FigureMotion {
  heading: number;
  phase: number;
  moving: boolean;
}

export function numberTexture(number: number | undefined) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  if (number !== undefined) {
    context.font = "800 84px Manrope, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineWidth = 10;
    context.strokeStyle = "rgba(10,20,26,.55)";
    context.strokeText(String(number), 64, 68);
    context.fillStyle = "#ffffff";
    context.fillText(String(number), 64, 68);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Turns the shortest way from one heading to another. */
export function approachAngle(current: number, target: number, amount: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * amount;
}

/** A body part turned on a lathe from a side profile of [radius, height] pairs, in units of the figure's height. */
export function useLathe(profile: Array<[number, number]>, h: number) {
  const geometry = useMemo(
    () =>
      new THREE.LatheGeometry(
        profile.map(([radius, y]) => new THREE.Vector2(radius * h, y * h)),
        24,
      ),
    [h, profile],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

// Side profiles for the torso and shorts: narrow at the waist, full at the chest, sloping into the shoulders and neck.
// Both are squashed front to back, so the body reads as a body rather than a barrel.
export const TORSO_PROFILE: Array<[number, number]> = [
  [0.112, 0],
  [0.118, 0.06],
  [0.135, 0.14],
  [0.148, 0.21],
  [0.152, 0.25],
  [0.13, 0.29],
  [0.07, 0.315],
  [0.001, 0.32],
];
export const SHORTS_PROFILE: Array<[number, number]> = [
  [0.001, 0.09],
  [0.118, 0.09],
  [0.13, 0.05],
  [0.138, 0],
  [0.001, 0],
];
export const BODY_DEPTH = 0.7;
// Leg and arm segments, in units of the figure's height. The hips sit at 0.48 and the shoulders at 0.76.
export const HIP = 0.48,
  THIGH = 0.22,
  SHIN = 0.21,
  SHOULDER = 0.755,
  UPPER_ARM = 0.15,
  FOREARM = 0.14;
// The dribbling arm reaches forward and down beside the hip; with these joint angles the right hand sits at about
// 0.52 of the figure's height, 0.21 out to the side and 0.17 in front, which is where the ball meets it at the top.
export const DRIBBLE_ARM = { upper: -0.25, elbow: -0.75, spread: 0.2 },
  DRIBBLE_CONTACT_Y = 0.52,
  DRIBBLE_BALL_X = 0.21,
  DRIBBLE_BALL_Z = 0.17;

/**
 * A stylised player for the 3D view, built from basic shapes. Legs bend at hip and knee and arms at shoulder and elbow,
 * so a stride, a shot or a catch is only a rotation of those joints. `height` is in the marker's own units.
 */
export function PlayerFigure({
  height,
  color,
  number,
  outfit,
  motion,
  pose,
  passStyle = "direct",
  shotStyle = "jump",
  poseProgress = 0,
  releaseAt = 0.5,
  holding = false,
  Ball,
  ballRadius,
  selected,
}: {
  height: number;
  color: string;
  number?: number;
  outfit: FigureOutfit;
  motion: RefObject<FigureMotion>;
  pose: FigurePose;
  passStyle?: ExercisePassStyle;
  shotStyle?: ExerciseShotStyle;
  poseProgress?: number;
  releaseAt?: number;
  holding?: boolean;
  Ball: BallComponent;
  ballRadius: number;
  selected: boolean;
}) {
  const h = height,
    basketball = outfit === "basketball";
  const root = useRef<THREE.Group>(null),
    body = useRef<THREE.Group>(null),
    upper = useRef<THREE.Group>(null);
  const hips = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    knees = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const shoulders = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    elbows = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const torso = useLathe(TORSO_PROFILE, h),
    shortsShape = useLathe(SHORTS_PROFILE, h);
  const stride = useRef(0),
    jump = useRef(0),
    sway = useRef(Math.random() * Math.PI * 2),
    dribbleBall = useRef<THREE.Group>(null);
  const numberMap = useMemo(() => numberTexture(number), [number]);
  useEffect(() => () => numberMap.dispose(), [numberMap]);
  useFrame((_, delta) => {
    const state = motion.current,
      ease = 1 - Math.exp(-delta * (pose === "shoot" || pose === "pass" ? 20 : 12)),
      turn = 1 - Math.exp(-delta * 7);
    // Where the player is within a shot or pass: gathering the ball, bringing it up, or past the release.
    const progress = Math.min(1, Math.max(0, poseProgress)),
      released = progress >= releaseAt;
    const rise = releaseAt > 0 ? Math.min(1, progress / releaseAt) : 1,
      fall = releaseAt < 1 ? Math.max(0, (progress - releaseAt) / (1 - releaseAt)) : 1;
    const gathering = rise < 0.35;
    stride.current += ((state.moving ? 1 : 0) - stride.current) * ease;
    sway.current += delta * 1.6;
    const run = stride.current,
      still = 1 - run,
      phase = state.phase;
    const approach = (object: THREE.Object3D | null, axis: "x" | "y" | "z", target: number) => {
      if (object) object.rotation[axis] += (target - object.rotation[axis]) * ease;
    };
    // Turning is a little slower than the limbs, so a change of direction reads as a turn rather than a snap.
    if (root.current) root.current.rotation.y = approachAngle(root.current.rotation.y, state.heading, turn);
    // A jump shot follows the clock: a dip to load the legs, up to the highest point as the ball leaves the hands,
    // then back down to land. Standing players shift their weight a touch so nobody is frozen.
    // A lay-up rises higher than a jump shot and a dunk highest of all; a dunker hangs at the rim a moment before dropping.
    // The figures' arms are a little short, so a dunker jumps higher than life to put straight arms over the rim.
    const peak = (shotStyle === "dunk" ? 0.6 : shotStyle === "layup" ? 0.32 : 0.2) * h;
    if (pose === "shoot")
      jump.current = released
        ? Math.cos((Math.max(0, shotStyle === "dunk" ? (fall - 0.25) / 0.75 : fall) * Math.PI) / 2) * peak
        : gathering
          ? -Math.sin((rise / 0.35) * Math.PI) * 0.035 * h
          : Math.sin((((rise - 0.35) / 0.65) * Math.PI) / 2) * peak;
    else jump.current += (0 - jump.current) * (1 - Math.exp(-delta * 16));
    if (body.current) {
      // A runner rises twice a stride, once off each foot.
      body.current.position.y = jump.current + Math.abs(Math.cos(phase)) * 0.025 * h * run - 0.015 * h * run;
      body.current.rotation.z = Math.sin(sway.current) * 0.015 * still;
    }
    // The upper body leans into the run and twists slightly against the legs, as the arms drive.
    approach(upper.current, "x", 0.16 * run);
    if (upper.current) upper.current.rotation.y = Math.sin(phase) * 0.14 * run;
    hips.forEach((hip, index) => {
      // Each thigh swings forward and back; the knee folds while the leg comes through and straightens to land.
      const legPhase = phase + index * Math.PI,
        swing = Math.sin(legPhase);
      // In a jump shot the knees load in the gather, straighten in the air and give a little on landing.
      // A lay-up drives the right knee up off the left foot; a dunker tucks both knees in the air.
      const shotKnee = gathering && !released ? 0.85 : released ? 0.2 + fall * 0.35 : 0.25;
      const airborne = !gathering || released,
        driveKnee = index === 0;
      const [shotThigh, shotKneeBend] =
        shotStyle === "layup" && airborne
          ? driveKnee
            ? [-1.35, 1.6]
            : [0.25, 0.15]
          : shotStyle === "dunk" && airborne
            ? [-0.55, 0.95]
            : [-shotKnee * 0.45, shotKnee];
      const thigh = pose === "shoot" ? shotThigh : -swing * 0.7 * run;
      const knee =
        pose === "shoot" ? shotKneeBend : (0.12 + Math.max(0, Math.cos(legPhase)) * 1.25) * run + 0.05 * still;
      approach(hip.current, "x", thigh);
      approach(knees[index].current, "x", knee);
    });
    // A dribble bounces once every two steps. At the top of the bounce the ball meets the right hand, which pushes it
    // down by straightening the elbow; the ball is fastest at the floor and slows as it comes back up into the hand.
    const bounce = (((phase / (Math.PI * 2)) % 1) + 1) % 1,
      dribblePush = Math.sin(Math.PI * Math.min(1, bounce / 0.6));
    if (dribbleBall.current) {
      dribbleBall.current.visible = pose === "dribble";
      dribbleBall.current.position.y =
        ballRadius + (DRIBBLE_CONTACT_Y * h - ballRadius * 1.9) * Math.abs(Math.cos(Math.PI * bounce));
    }
    shoulders.forEach((shoulder, index) => {
      // Index 0 is the figure's right arm, the shooting and dribbling hand; index 1 is the guide hand.
      // Running, the arms drive against the legs with bent elbows. Catching, both hands reach together towards the passer.
      // Holding, the ball sits at the chest. A jump shot gathers the ball at the chest, sets it above the forehead with the
      // shooting elbow under the ball and the guide hand at its side, then the shooting arm extends up and follows through.
      // A pass brings the ball to the chest and pushes it out with both arms.
      const side = index ? 1 : -1,
        legPhase = phase + index * Math.PI,
        shootingHand = index === 0;
      const chest: [number, number, number] = [-0.75, -1.55, -0.16];
      // A lay-up carries the ball up in the right hand and lays it off at full stretch. A dunk holds the ball high in both
      // hands and slams it down through the rim; in an alley-oop the hands reach up for the lob before it arrives.
      const [upperArm, elbow, spread] =
        pose === "shoot" && shotStyle === "layup"
          ? released
            ? shootingHand
              ? [-2.85, -0.05, 0.02]
              : [-1.3, -0.5, 0.3]
            : gathering
              ? chest
              : shootingHand
                ? [-2.6, -0.6, 0.02]
                : [-1.5, -0.6, 0.3]
          : // Both hands hold the ball straight overhead, or reach straight up for an alley-oop lob, then slam forward and down through the rim.
            pose === "shoot" && shotStyle === "dunk"
            ? released
              ? [-2.25, -0.05, 0.04]
              : gathering && holding
                ? chest
                : [-3.0, -0.15, 0.06]
            : pose === "shoot"
              ? released
                ? shootingHand
                  ? [-2.65, -0.08, 0.02]
                  : [-2.05, -0.75, 0.3]
                : gathering
                  ? chest
                  : shootingHand
                    ? [-2.35, -1.75, 0.02]
                    : [-2.1, -1.45, 0.32]
              : // A lob is lifted above the head and released high; a bounce pass is pushed down towards the floor.
                pose === "pass"
                ? passStyle === "lob"
                  ? released
                    ? [-2.7, -0.1, 0.05]
                    : [-2.35, -1.2, 0.08]
                  : passStyle === "bounce"
                    ? released
                      ? [-0.85, -0.05, -0.08]
                      : chest
                    : released
                      ? [-1.4, -0.08, -0.06]
                      : chest
                : // A lob is caught with the hands high, a bounce pass low at the waist.
                  pose === "catch"
                  ? passStyle === "lob"
                    ? [-2.5, -0.3, -0.15]
                    : passStyle === "bounce"
                      ? [-0.7, -0.3, -0.25]
                      : [-1.2, -0.35, -0.2]
                  : pose === "hold"
                    ? chest
                    : pose === "dribble"
                      ? shootingHand
                        ? [
                            DRIBBLE_ARM.upper + 0.1 * dribblePush,
                            DRIBBLE_ARM.elbow + 0.42 * dribblePush,
                            DRIBBLE_ARM.spread,
                          ]
                        : [-0.6, -1.05, 0.25]
                      : [Math.sin(legPhase) * 0.65 * run, -(0.25 * still + 1.45 * run), 0.12];
      approach(shoulder.current, "x", upperArm);
      approach(shoulder.current, "z", side * spread);
      approach(elbows[index].current, "x", elbow);
    });
  });
  const jersey = (
    <meshStandardMaterial
      color={color}
      roughness={0.55}
      emissive={selected ? color : "#000"}
      emissiveIntensity={selected ? 0.35 : 0}
    />
  );
  const skin = <meshStandardMaterial color={FIGURE_SKIN} roughness={0.7} />;
  const shorts = <meshStandardMaterial color={color} roughness={0.6} />;
  const sock = <meshStandardMaterial color={basketball ? "#f4f6f6" : color} roughness={0.7} />;
  const shoe = <meshStandardMaterial color={basketball ? "#f8f9f9" : "#1f272c"} roughness={0.5} />;
  const hair = <meshStandardMaterial color={FIGURE_HAIR} roughness={0.85} />;
  // Basketball shorts reach the knee and the jersey is sleeveless; football has short shorts, sleeves and long socks.
  const shortsLength = basketball ? THIGH : 0.11,
    sockLength = basketball ? 0.07 : 0.16;
  return (
    <group ref={root}>
      <group ref={dribbleBall} position={[-DRIBBLE_BALL_X * h, ballRadius, DRIBBLE_BALL_Z * h]} visible={false}>
        <Ball radius={ballRadius} castShadow />
      </group>
      <group ref={body}>
        {[-1, 1].map((side, index) => (
          <group key={side} ref={hips[index]} position={[side * 0.068 * h, HIP * h, 0]}>
            <mesh position={[0, (-shortsLength / 2) * h, 0]} castShadow>
              <cylinderGeometry args={[0.068 * h, 0.062 * h, shortsLength * h, 12]} />
              {shorts}
            </mesh>
            {!basketball && (
              <mesh position={[0, -(shortsLength + (THIGH - shortsLength) / 2) * h, 0]} castShadow>
                <cylinderGeometry args={[0.05 * h, 0.045 * h, (THIGH - shortsLength) * h, 10]} />
                {skin}
              </mesh>
            )}
            <group ref={knees[index]} position={[0, -THIGH * h, 0]}>
              <mesh position={[0, (-SHIN / 2) * h, 0]} castShadow>
                <cylinderGeometry args={[0.044 * h, 0.034 * h, SHIN * h, 10]} />
                {skin}
              </mesh>
              <mesh position={[0, -(SHIN - sockLength / 2) * h, 0]} castShadow>
                <cylinderGeometry args={[0.04 * h, 0.036 * h, sockLength * h, 10]} />
                {sock}
              </mesh>
              <mesh position={[0, -(SHIN + 0.02) * h, 0.028 * h]} castShadow>
                <boxGeometry args={[0.075 * h, 0.045 * h, 0.15 * h]} />
                {shoe}
              </mesh>
            </group>
          </group>
        ))}
        <mesh geometry={shortsShape} position={[0, (HIP - 0.03) * h, 0]} scale={[1, 1, BODY_DEPTH + 0.1]} castShadow>
          {shorts}
        </mesh>
        <group ref={upper} position={[0, HIP * h, 0]}>
          <mesh geometry={torso} position={[0, 0.02 * h, 0]} scale={[1, 1, BODY_DEPTH]} castShadow>
            {jersey}
          </mesh>
          {/* A small number on the chest and a big one on the back, as on a real jersey, so the front and back differ. */}
          {[1, -1].map((side) => (
            <mesh
              key={side}
              position={[0, (side > 0 ? 0.21 : 0.17) * h, side * 0.106 * h]}
              rotation={[0, side > 0 ? 0 : Math.PI, 0]}
            >
              <planeGeometry args={side > 0 ? [0.08 * h, 0.08 * h] : [0.15 * h, 0.15 * h]} />
              <meshBasicMaterial map={numberMap} transparent depthWrite={false} />
            </mesh>
          ))}
          {[-1, 1].map((side, index) => (
            <group key={side} ref={shoulders[index]} position={[side * 0.165 * h, (SHOULDER - HIP) * h, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.048 * h, 12, 10]} />
                {basketball ? skin : jersey}
              </mesh>
              {!basketball && (
                <mesh position={[0, -0.045 * h, 0]} castShadow>
                  <cylinderGeometry args={[0.047 * h, 0.043 * h, 0.09 * h, 10]} />
                  {jersey}
                </mesh>
              )}
              <mesh position={[0, (-UPPER_ARM / 2) * h, 0]} castShadow>
                <cylinderGeometry args={[0.036 * h, 0.031 * h, UPPER_ARM * h, 10]} />
                {skin}
              </mesh>
              <group ref={elbows[index]} position={[0, -UPPER_ARM * h, 0]}>
                <mesh position={[0, (-FOREARM / 2) * h, 0]} castShadow>
                  <cylinderGeometry args={[0.031 * h, 0.026 * h, FOREARM * h, 10]} />
                  {skin}
                </mesh>
                <mesh position={[0, -(FOREARM + 0.02) * h, 0]} castShadow>
                  <sphereGeometry args={[0.032 * h, 10, 8]} />
                  {skin}
                </mesh>
                {/* The ball rides in the shooting hand, nudged towards the middle so both hands hold it at the chest. */}
                {index === 0 && holding && (
                  <group position={[0.06 * h, -(FOREARM + 0.02) * h - ballRadius * 0.7, ballRadius * 0.6]}>
                    <Ball radius={ballRadius} castShadow />
                  </group>
                )}
              </group>
            </group>
          ))}
          <mesh position={[0, 0.33 * h, 0]}>
            <cylinderGeometry args={[0.04 * h, 0.046 * h, 0.06 * h, 10]} />
            {skin}
          </mesh>
          <group position={[0, 0.42 * h, 0]}>
            <mesh scale={[1, 1.1, 1]} castShadow>
              <sphereGeometry args={[0.083 * h, 20, 16]} />
              {skin}
            </mesh>
            {/* Hair covers the whole crown and the back of the head down to the neck; the face stays clear, so which way a
            figure looks reads from any camera angle, also from straight above. */}
            <mesh scale={[1, 1.1, 1]}>
              <sphereGeometry args={[0.088 * h, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
              {hair}
            </mesh>
            <mesh scale={[1, 1.1, 1]}>
              <sphereGeometry args={[0.088 * h, 20, 12, Math.PI, Math.PI, 0, Math.PI * 0.7]} />
              {hair}
            </mesh>
          </group>
        </group>
        {/* An invisible column makes the whole figure easy to click. */}
        <mesh position={[0, 0.5 * h, 0]}>
          <cylinderGeometry args={[0.2 * h, 0.2 * h, h, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
