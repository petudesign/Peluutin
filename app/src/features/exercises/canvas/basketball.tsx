import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import { BASKETBALL_HOOP_FROM_BASELINE, getExerciseCourt } from "../exerciseCourts";
import { createAnnotationStrokeGeometry } from "./annotations";
import { CourtSurfaceProps, arc } from "./primitives";

// FIBA court markings in metres, measured from the baseline or the basket.
export const BASKETBALL_SCENE_METERS = getExerciseCourt("basketball").pace.metersPerUnit;
export const BASKETBALL = {
  courtWidth: 15,
  basket: BASKETBALL_HOOP_FROM_BASELINE,
  backboard: 1.2,
  backboardWidth: 1.8,
  keyLength: 5.8,
  keyHalfWidth: 2.45,
  circle: 1.8,
  threePoint: 6.75,
  cornerThree: 6.6,
  noCharge: 1.25,
  rim: 3.05,
} as const;

export const RIM_RADIUS = 0.225;

// A net hangs about 40 cm and narrows towards the bottom; its cords cross into diamonds between the rings.
export function HoopNet({ radius, depth }: { radius: number; depth: number }) {
  const geometry = useMemo(() => {
    const cords = 12,
      levels = 4,
      step = (Math.PI * 2) / cords,
      points: THREE.Vector3[] = [];
    const at = (level: number, index: number) => {
      const t = level / levels,
        ring = radius * (1 - t * 0.42),
        angle = (index + level * 0.5) * step;
      return new THREE.Vector3(Math.cos(angle) * ring, -depth * t, Math.sin(angle) * ring);
    };
    for (let level = 0; level < levels; level += 1) {
      for (let index = 0; index < cords; index += 1)
        points.push(at(level, index), at(level + 1, index), at(level, index), at(level + 1, index - 1));
    }
    for (let index = 0; index < cords; index += 1) points.push(at(levels, index), at(levels, index + 1));
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [depth, radius]);
  const material = useMemo(
    () => new THREE.LineBasicMaterial({ color: "#f4f6f6", transparent: true, opacity: 0.85 }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <lineSegments geometry={geometry} material={material} />;
}

export function BasketballHoop({ baseline, direction, scale }: { baseline: number; direction: 1 | -1; scale: number }) {
  const at = (meters: number) => baseline + direction * meters * scale,
    rimY = BASKETBALL.rim * scale,
    boardY = (BASKETBALL.rim + 0.4) * scale,
    poleX = baseline - direction * 0.55;
  const boardFace = at(BASKETBALL.backboard) + direction * 0.025,
    rimBack = at(BASKETBALL.basket) - direction * RIM_RADIUS * scale;
  return (
    <group>
      <mesh position={[poleX, rimY * 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, rimY * 1.24, 14]} />
        <meshStandardMaterial color="#33424a" roughness={0.5} />
      </mesh>
      <mesh position={[(poleX + at(BASKETBALL.backboard)) / 2, rimY * 1.18, 0]}>
        <boxGeometry args={[Math.abs(at(BASKETBALL.backboard) - poleX), 0.07, 0.07]} />
        <meshStandardMaterial color="#33424a" roughness={0.5} />
      </mesh>
      <mesh position={[at(BASKETBALL.backboard), boardY, 0]}>
        <boxGeometry args={[0.05, 1.05 * scale, BASKETBALL.backboardWidth * scale]} />
        <meshStandardMaterial color="#f4f7f8" roughness={0.3} transparent opacity={0.88} />
      </mesh>
      <mesh position={[at(BASKETBALL.basket), rimY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RIM_RADIUS * scale, 0.025, 8, 28]} />
        <meshStandardMaterial color="#e5541f" roughness={0.45} />
      </mesh>
      {/* The rim is bolted to the backboard by a short bracket that spans the gap to the ring. */}
      <mesh position={[(boardFace + rimBack) / 2, rimY - 0.015, 0]}>
        <boxGeometry args={[Math.abs(rimBack - boardFace) + 0.02, 0.045, 0.14 * scale]} />
        <meshStandardMaterial color="#d24a1a" roughness={0.45} />
      </mesh>
      <mesh position={[boardFace + direction * 0.012, rimY - 0.06 * scale, 0]}>
        <boxGeometry args={[0.025, 0.2 * scale, 0.26 * scale]} />
        <meshStandardMaterial color="#d24a1a" roughness={0.45} />
      </mesh>
      <group position={[at(BASKETBALL.basket), rimY, 0]}>
        <HoopNet radius={RIM_RADIUS * scale} depth={0.42 * scale} />
      </group>
    </group>
  );
}

export function BasketballEnd({
  baseline,
  direction,
  scale,
  color,
}: {
  baseline: number;
  direction: 1 | -1;
  scale: number;
  color: string;
}) {
  const at = (meters: number) => baseline + direction * meters * scale,
    keyEnd = at(BASKETBALL.keyLength),
    keyHalf = BASKETBALL.keyHalfWidth * scale,
    basket = at(BASKETBALL.basket);
  const facing = direction > 0 ? 0 : Math.PI,
    threeAngle = Math.asin(BASKETBALL.cornerThree / BASKETBALL.threePoint),
    corner = BASKETBALL.cornerThree * scale;
  const lines = useMemo(
    () => ({
      // The corner lines run from the baseline to where they meet the arc; the arc starts on the -direction side.
      threePoint: [
        [baseline, -direction * corner] as [number, number],
        ...arc(basket, 0, BASKETBALL.threePoint * scale, facing - threeAngle, facing + threeAngle, 48),
        [baseline, direction * corner] as [number, number],
      ],
      // Only the half of the free-throw circle outside the key is drawn, as on most courts; FIBA's dashed inner half is left out.
      freeThrow: arc(keyEnd, 0, BASKETBALL.circle * scale, facing - Math.PI / 2, facing + Math.PI / 2, 24),
      noCharge: arc(basket, 0, BASKETBALL.noCharge * scale, facing - Math.PI / 2, facing + Math.PI / 2, 20),
    }),
    [baseline, basket, corner, direction, facing, keyEnd, scale, threeAngle],
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(baseline + keyEnd) / 2, 0.012, 0]}>
        <planeGeometry args={[Math.abs(keyEnd - baseline), keyHalf * 2]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <CourtLine
        points={[
          [baseline, -keyHalf],
          [keyEnd, -keyHalf],
          [keyEnd, keyHalf],
          [baseline, keyHalf],
        ]}
      />
      <CourtLine points={lines.freeThrow} />
      <CourtLine points={lines.noCharge} />
      <CourtLine points={lines.threePoint} />
      <BasketballHoop baseline={baseline} direction={direction} scale={scale} />
    </group>
  );
}

export const LINE_FOR_COURT = "#f5efe4";

// Hairlines vanish against parquet, so court markings are flat strips about 5 cm wide.
export function CourtLine({ points }: { points: Array<[number, number]> }) {
  const geometry = useMemo(
    () =>
      createAnnotationStrokeGeometry(
        { id: "court-line", kind: "draw", color: LINE_FOR_COURT, points: points.map(([x, z]) => ({ x, z })) },
        0.022,
      ),
    [points],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={LINE_FOR_COURT} side={THREE.DoubleSide} />
    </mesh>
  );
}

// Memoised so playback frames, which re-render the scene, do not rebuild the line geometry.
export const BasketballCourt = memo(function BasketballCourt({ preset, dimensions, style }: CourtSurfaceProps) {
  const halfLength = dimensions.length / 2,
    halfWidth = dimensions.width / 2,
    scale = dimensions.width / BASKETBALL.courtWidth,
    half = preset === "half";
  const wood = style === "wood",
    apron = wood ? "#6f4d31" : "#0c1418",
    boards = wood ? ["#c48c52", "#cd975e"] : ["#111c21", "#15222a"],
    key = wood ? "#a4492b" : "#1b3a47";
  const boardWidth = dimensions.width / 20,
    centerX = half ? halfLength : 0;
  const centerCircle = useMemo(
    () =>
      half
        ? arc(centerX, 0, BASKETBALL.circle * scale, Math.PI / 2, Math.PI * 1.5, 28)
        : arc(0, 0, BASKETBALL.circle * scale, 0, Math.PI * 2, 56),
    [centerX, half, scale],
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[dimensions.groundLength, dimensions.groundWidth]} />
        <meshStandardMaterial color={apron} roughness={0.9} />
      </mesh>
      {Array.from({ length: 20 }, (_, index) => (
        <mesh
          key={index}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.006, -halfWidth + boardWidth / 2 + index * boardWidth]}
          receiveShadow
        >
          <planeGeometry args={[dimensions.length, boardWidth]} />
          <meshStandardMaterial color={boards[index % 2]} roughness={0.62} />
        </mesh>
      ))}
      <CourtLine
        points={[
          [-halfLength, -halfWidth],
          [halfLength, -halfWidth],
          [halfLength, halfWidth],
          [-halfLength, halfWidth],
          [-halfLength, -halfWidth],
        ]}
      />
      <CourtLine
        points={[
          [centerX, -halfWidth],
          [centerX, halfWidth],
        ]}
      />
      <CourtLine points={centerCircle} />
      <BasketballEnd baseline={-halfLength} direction={1} scale={scale} color={key} />
      {!half && <BasketballEnd baseline={halfLength} direction={-1} scale={scale} color={key} />}
    </group>
  );
});

export function basketballTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#df6d2a";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#2a1a12";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(0, 64);
  context.lineTo(256, 64);
  [64, 192].forEach((x) => {
    context.moveTo(x, 0);
    context.lineTo(x, 128);
  });
  context.stroke();
  [0, 128].forEach((x) => {
    context.beginPath();
    context.ellipse(x + 64, 64, 34, 64, 0, 0, Math.PI * 2);
    context.stroke();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function Basketball({ radius, castShadow = false }: { radius: number; castShadow?: boolean }) {
  const ballMap = useMemo(basketballTexture, []);
  useEffect(() => () => ballMap.dispose(), [ballMap]);
  return (
    <mesh castShadow={castShadow} rotation={[0, 0, Math.PI / 2]}>
      <sphereGeometry args={[radius, 24, 24]} />
      <meshStandardMaterial map={ballMap} roughness={0.8} />
    </mesh>
  );
}
