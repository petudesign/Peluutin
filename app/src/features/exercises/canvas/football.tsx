import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { type ExercisePitchDimensions } from "../exerciseCourts";
import { type ExerciseGoalSize } from "../exerciseTypes";
import { CourtSurfaceProps, LINE, PitchLine, arc } from "./primitives";

export const GOAL_DIMENSIONS: Record<ExerciseGoalSize, { width: number; height: number; depth: number }> = {
  small: { width: 1.15, height: 0.3, depth: 0.36 },
  youth: { width: 1.4, height: 0.46, depth: 0.52 },
  full: { width: 2.05, height: 0.58, depth: 0.65 },
};

export function GoalNet({ x, back, width, height }: { x: number; back: number; width: number; height: number }) {
  const geometry = useMemo(() => {
    const points: THREE.Vector3[] = [],
      halfWidth = width / 2;
    const segment = (a: [number, number, number], b: [number, number, number]) =>
      points.push(new THREE.Vector3(...a), new THREE.Vector3(...b));
    for (let index = 0; index <= 6; index += 1) {
      const z = -halfWidth + (width * index) / 6;
      segment([back, 0.02, z], [back, height, z]);
      segment([x, height, z], [back, height, z]);
    }
    for (let index = 0; index <= 4; index += 1) {
      const y = 0.02 + ((height - 0.02) * index) / 4;
      segment([back, y, -halfWidth], [back, y, halfWidth]);
      segment([x, y, -halfWidth], [back, y, -halfWidth]);
      segment([x, y, halfWidth], [back, y, halfWidth]);
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [back, height, width, x]);
  const material = useMemo(
    () => new THREE.LineBasicMaterial({ color: "#91a5ad", transparent: true, opacity: 0.68 }),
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

export function Goal({ x, flip = false, size }: { x: number; flip?: boolean; size: ExerciseGoalSize }) {
  const dimensions = GOAL_DIMENSIONS[size],
    depth = flip ? dimensions.depth : -dimensions.depth,
    back = x + depth,
    middle = x + depth / 2,
    halfWidth = dimensions.width / 2;
  return (
    <group>
      {[x, back].flatMap((postX, row) =>
        [-halfWidth, halfWidth].map((z) => (
          <mesh key={`${row}-${z}`} position={[postX, dimensions.height / 2, z]}>
            <cylinderGeometry args={[0.024, 0.024, dimensions.height, 12]} />
            <meshStandardMaterial color="#e4ebed" roughness={0.45} />
          </mesh>
        )),
      )}
      {[x, back].map((postX) => (
        <mesh key={postX} position={[postX, dimensions.height, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, dimensions.width, 12]} />
          <meshStandardMaterial color="#e4ebed" roughness={0.45} />
        </mesh>
      ))}
      {[-halfWidth, halfWidth].map((z) => (
        <mesh key={z} position={[middle, dimensions.height, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, Math.abs(depth), 10]} />
          <meshStandardMaterial color="#d7e1e4" roughness={0.5} />
        </mesh>
      ))}
      <GoalNet x={x} back={back} width={dimensions.width} height={dimensions.height} />
    </group>
  );
}

export function FootballPitch({ dimensions, reference, goalSize, style }: CourtSurfaceProps) {
  const halfLength = dimensions.length / 2,
    halfWidth = dimensions.width / 2;
  const scaleX = dimensions.length / reference.length,
    scaleZ = dimensions.width / reference.width;
  const centerRadius = 1.03 * scaleZ,
    center = useMemo(() => arc(0, 0, centerRadius, 0, Math.PI * 2, 56), [centerRadius]),
    boxArcAngle = Math.acos(0.375),
    stripeWidth = dimensions.groundLength / 12;
  const stripeA = style === "dark" ? "#101a1f" : "#286b39",
    stripeB = style === "dark" ? "#17252a" : "#2f7640";
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[dimensions.groundLength, dimensions.groundWidth]} />
        <meshStandardMaterial color={stripeA} roughness={0.96} />
      </mesh>
      {Array.from({ length: 12 }, (_, index) => (
        <mesh
          key={index}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-dimensions.groundLength / 2 + stripeWidth / 2 + index * stripeWidth, 0.006, 0]}
        >
          <planeGeometry args={[stripeWidth, dimensions.groundWidth]} />
          <meshStandardMaterial color={index % 2 ? stripeB : stripeA} roughness={0.98} />
        </mesh>
      ))}
      {style !== "plain-grass" && (
        <>
          <PitchLine
            points={[
              [-halfLength, -halfWidth],
              [halfLength, -halfWidth],
              [halfLength, halfWidth],
              [-halfLength, halfWidth],
              [-halfLength, -halfWidth],
            ]}
          />
          <PitchLine
            points={[
              [0, -halfWidth],
              [0, halfWidth],
            ]}
          />
          <PitchLine points={center} />
          {[1, -1].map((side) => {
            const end = side * halfLength,
              penalty = side * (halfLength - 1.33 * scaleX),
              goal = side * (halfLength - 0.57 * scaleX),
              spot = side * (halfLength - 1.03 * scaleX),
              penaltyHalfWidth = 2.05 * scaleZ,
              goalHalfWidth = 0.9 * scaleZ;
            return (
              <group key={side}>
                <PitchLine
                  points={[
                    [end, -penaltyHalfWidth],
                    [penalty, -penaltyHalfWidth],
                    [penalty, penaltyHalfWidth],
                    [end, penaltyHalfWidth],
                  ]}
                />
                <PitchLine
                  points={[
                    [end, -goalHalfWidth],
                    [goal, -goalHalfWidth],
                    [goal, goalHalfWidth],
                    [end, goalHalfWidth],
                  ]}
                />
                <mesh position={[spot, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.045, 18]} />
                  <meshBasicMaterial color={LINE} />
                </mesh>
                <PitchLine
                  points={arc(
                    spot,
                    0,
                    0.8 * scaleZ,
                    side > 0 ? Math.PI - boxArcAngle : -boxArcAngle,
                    side > 0 ? Math.PI + boxArcAngle : boxArcAngle,
                  )}
                />
              </group>
            );
          })}
          {(
            [
              [-halfLength, -halfWidth, 0, Math.PI / 2],
              [halfLength, -halfWidth, Math.PI / 2, Math.PI],
              [-halfLength, halfWidth, -Math.PI / 2, 0],
              [halfLength, halfWidth, Math.PI, Math.PI * 1.5],
            ] as Array<[number, number, number, number]>
          ).map(([x, z, from, to], index) => (
            <PitchLine key={index} points={arc(x, z, 0.18 * scaleZ, from, to, 10)} />
          ))}
          <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.05, 18]} />
            <meshBasicMaterial color={LINE} />
          </mesh>
          <Goal x={-halfLength - 0.04} size={goalSize} />
          <Goal x={halfLength + 0.04} flip size={goalSize} />
        </>
      )}
    </group>
  );
}

export function Boards({ dimensions }: { dimensions: ExercisePitchDimensions }) {
  const [logo, setLogo] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let active = true,
      loaded: THREE.Texture | undefined;
    new THREE.TextureLoader().load("/icons/peluutin-192.png", (texture) => {
      loaded = texture;
      texture.colorSpace = THREE.SRGBColorSpace;
      if (active) setLogo(texture);
    });
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, []);
  const wordmark = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 80;
    const context = canvas.getContext("2d")!;
    context.font = "800 42px Manrope, sans-serif";
    context.textAlign = "center";
    context.fillStyle = "#f5f8fa";
    context.fillText("Peluutin", 150, 53);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => wordmark.dispose(), [wordmark]);
  const boards = useMemo(() => {
    const result: Array<{ x: number; z: number; rot: number; w: number; branded?: boolean }> = [],
      longCount = Math.max(6, Math.floor(dimensions.length / 1.8)),
      shortCount = Math.max(4, Math.floor(dimensions.width / 1.4)),
      longW = (dimensions.length / longCount) * 0.92,
      shortW = (dimensions.width / shortCount) * 0.88,
      brandedLeft = Math.floor((longCount - 1) / 2),
      brandedRight = Math.ceil((longCount - 1) / 2);
    for (let index = 0; index < longCount; index += 1) {
      const x = -dimensions.length / 2 + (dimensions.length * (index + 0.5)) / longCount,
        branded = index === brandedLeft || index === brandedRight;
      result.push(
        { x, z: -dimensions.width / 2 - 0.33, rot: 0, w: longW, branded },
        { x, z: dimensions.width / 2 + 0.33, rot: 0, w: longW, branded },
      );
    }
    for (let index = 0; index < shortCount; index += 1) {
      const z = -dimensions.width / 2 + (dimensions.width * (index + 0.5)) / shortCount;
      if (Math.abs(z) < 1.3) continue;
      result.push(
        { x: -dimensions.length / 2 - 0.33, z, rot: Math.PI / 2, w: shortW },
        { x: dimensions.length / 2 + 0.33, z, rot: Math.PI / 2, w: shortW },
      );
    }
    return result;
  }, [dimensions]);
  return (
    <group>
      {boards.map((board, index) => {
        const innerSide = board.z > 0 ? -1 : 1;
        return (
          <group key={index}>
            <mesh position={[board.x, 0.13, board.z]} rotation={[0, board.rot, 0]}>
              <boxGeometry args={[board.w, 0.28, 0.07]} />
              <meshStandardMaterial
                color={board.branded ? "#17324d" : index % 3 === 0 ? "#194263" : "#162934"}
                emissive={board.branded ? "#0d2840" : index % 3 === 0 ? "#0d3658" : "#091820"}
                emissiveIntensity={0.45}
              />
            </mesh>
            {board.branded && (
              <group
                position={[board.x, 0.14, board.z + innerSide * 0.041]}
                rotation={[0, innerSide < 0 ? Math.PI : 0, 0]}
              >
                {logo && (
                  <mesh position={[-0.47, 0, 0]}>
                    <planeGeometry args={[0.25, 0.25]} />
                    <meshBasicMaterial map={logo} transparent toneMapped={false} />
                  </mesh>
                )}
                <mesh position={[0.18, 0, 0]}>
                  <planeGeometry args={[0.9, 0.24]} />
                  <meshBasicMaterial map={wordmark} transparent toneMapped={false} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

export function soccerBallTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#f4f3ec";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#9da2a3";
  context.lineWidth = 3;
  const patches = [
    [34, 34],
    [112, 25],
    [204, 38],
    [74, 96],
    [166, 91],
    [246, 102],
  ];
  patches.forEach(([cx, cy], index) => {
    context.beginPath();
    for (let point = 0; point < 5; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI * 2) / 5,
        x = cx + Math.cos(angle) * 13,
        y = cy + Math.sin(angle) * 13;
      point ? context.lineTo(x, y) : context.moveTo(x, y);
    }
    context.closePath();
    context.fillStyle = "#20292d";
    context.fill();
    const next = patches[(index + 1) % patches.length];
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(next[0], next[1]);
    context.stroke();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function SoccerBall({ radius, castShadow = false }: { radius: number; castShadow?: boolean }) {
  const ballMap = useMemo(soccerBallTexture, []);
  useEffect(() => () => ballMap.dispose(), [ballMap]);
  return (
    <>
      <mesh castShadow={castShadow}>
        <sphereGeometry args={[radius, 24, 24]} />
        <meshStandardMaterial map={ballMap} color="#f8f7f0" roughness={0.72} />
      </mesh>
      <mesh position={[0, radius * 0.97, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius * 0.37, 5]} />
        <meshBasicMaterial color="#182126" toneMapped={false} />
      </mesh>
    </>
  );
}

export function FootballSurface(props: CourtSurfaceProps) {
  return (
    <>
      <FootballPitch {...props} />
      {props.style !== "plain-grass" && <Boards dimensions={props.dimensions} />}
    </>
  );
}
