import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, type RefObject } from "react";
import * as THREE from "three";
import { getExerciseAnnotationPoints, type ExerciseAnnotation, type ExercisePitchOrientation } from "../exerciseTypes";
import { textureFor } from "./textures";

export function Annotation({
  item,
  erase,
  editing,
  selected,
  theme,
  interactive,
  onErase,
  onSelect,
}: {
  item: ExerciseAnnotation;
  erase: boolean;
  editing: boolean;
  selected: boolean;
  theme: "light" | "dark";
  interactive: boolean;
  onErase: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const click = (event: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    event.stopPropagation();
    erase ? onErase(item.id) : onSelect(item.id);
  };
  const texture = useMemo(
    () => (item.kind === "text" ? textureFor(item.text || "Teksti", 28, theme) : null),
    [item.kind, item.text, theme],
  );
  useEffect(() => () => texture?.dispose(), [texture]);
  if (item.kind === "text")
    return editing ? null : (
      <sprite
        onPointerDown={click}
        position={[item.points[0]?.x || 0, 0.16, item.points[0]?.z || 0]}
        scale={[1.8, 0.5, 1]}
      >
        <spriteMaterial map={texture} transparent depthTest={false} />
      </sprite>
    );
  return <AnnotationStroke item={item} selected={selected} interactive={interactive} onPointerDown={click} />;
}

export function createAnnotationStrokeGeometry(item: ExerciseAnnotation, halfWidth: number) {
  const points = getExerciseAnnotationPoints(item).filter(
    (point, index, all) => index === 0 || Math.hypot(point.x - all[index - 1].x, point.z - all[index - 1].z) > 0.0001,
  );
  const vertices: number[] = [],
    indices: number[] = [];
  if (item.kind === "arrow") {
    // Independent strips keep the arrowhead joins stable in every direction.
    points.slice(1).forEach((end, index) => {
      const start = points[index],
        dx = end.x - start.x,
        dz = end.z - start.z,
        length = Math.hypot(dx, dz);
      if (length < 0.0001) return;
      const nx = (-dz / length) * halfWidth,
        nz = (dx / length) * halfWidth,
        n = vertices.length / 3;
      vertices.push(
        start.x + nx,
        0.018,
        start.z + nz,
        start.x - nx,
        0.018,
        start.z - nz,
        end.x + nx,
        0.018,
        end.z + nz,
        end.x - nx,
        0.018,
        end.z - nz,
      );
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    });
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    result.setIndex(indices);
    return result;
  }
  const closed =
    points.length > 2 && Math.hypot(points[0].x - points.at(-1)!.x, points[0].z - points.at(-1)!.z) < 0.0001;
  points.forEach((point, index) => {
    const before = points[index - 1] ?? (closed ? points.at(-2)! : point);
    const after = points[index + 1] ?? (closed ? points[1] : point);
    const incoming = new THREE.Vector2(point.x - before.x, point.z - before.z).normalize();
    const outgoing = new THREE.Vector2(after.x - point.x, after.z - point.z).normalize();
    if (incoming.lengthSq() === 0) incoming.copy(outgoing);
    if (outgoing.lengthSq() === 0) outgoing.copy(incoming);
    const normal = new THREE.Vector2(-incoming.y - outgoing.y, incoming.x + outgoing.x).normalize();
    const scale = Math.min(
      halfWidth * 3,
      halfWidth / Math.max(0.1, normal.dot(new THREE.Vector2(-outgoing.y, outgoing.x))),
    );
    normal.multiplyScalar(scale);
    vertices.push(point.x + normal.x, 0.018, point.z + normal.y, point.x - normal.x, 0.018, point.z - normal.y);
    if (index > 0) {
      const n = index * 2;
      indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  });
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  result.setIndex(indices);
  return result;
}

export function AnnotationStroke({
  item,
  selected,
  interactive,
  onPointerDown,
}: {
  item: ExerciseAnnotation;
  selected: boolean;
  interactive: boolean;
  onPointerDown: (event: ThreeEvent<PointerEvent>) => void;
}) {
  const geometry = useMemo(
    () => createAnnotationStrokeGeometry(item, ({ 1: 0.012, 2: 0.026, 3: 0.05 } as const)[item.width ?? 2]),
    [item],
  );
  const hitGeometry = useMemo(
    () => (interactive && (item.width ?? 2) !== 3 ? createAnnotationStrokeGeometry(item, 0.075) : null),
    [item, interactive],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      hitGeometry?.dispose();
    },
    [geometry, hitGeometry],
  );
  return (
    <group>
      <mesh geometry={geometry} onPointerDown={onPointerDown}>
        <meshBasicMaterial color={selected ? "#fff" : item.color} side={THREE.DoubleSide} />
      </mesh>
      {hitGeometry && (
        <mesh geometry={hitGeometry} onPointerDown={onPointerDown}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

export function TextEditorTracker({
  item,
  inputRef,
  orientation,
}: {
  item: ExerciseAnnotation;
  inputRef: RefObject<HTMLInputElement | null>;
  orientation: ExercisePitchOrientation;
}) {
  const { camera, size } = useThree(),
    point = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (!inputRef.current) return;
    const x = item.points[0]?.x || 0,
      z = item.points[0]?.z || 0;
    point.set(orientation === "portrait" ? z : x, 0.24, orientation === "portrait" ? -x : z).project(camera);
    inputRef.current.style.left = `${(point.x * 0.5 + 0.5) * size.width}px`;
    inputRef.current.style.top = `${(-point.y * 0.5 + 0.5) * size.height}px`;
  });
  return null;
}
