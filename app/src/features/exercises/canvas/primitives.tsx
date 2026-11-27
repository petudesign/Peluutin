import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { type ExercisePitchDimensions } from "../exerciseCourts";
import { type ExerciseGoalSize, type ExercisePitchPreset, type ExercisePitchStyle } from "../exerciseTypes";

export const LINE = "#b8c8cc",
  TWO_D_VERTICAL_OFFSET = -0.38;

export function PitchLine({
  points,
  color = LINE,
  y = 0.055,
}: {
  points: Array<[number, number]>;
  color?: string;
  y?: number;
}) {
  const geometry = useMemo(
    () => new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, y, z))),
    [points, y],
  );
  const material = useMemo(() => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.96 }), [color]);
  const line = useMemo(() => new THREE.Line(geometry, material), [geometry, material]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <primitive object={line} />;
}

export function arc(
  cx: number,
  cz: number,
  radius: number,
  from: number,
  to: number,
  count = 28,
): Array<[number, number]> {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / count;
    return [cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius];
  });
}

export interface CourtSurfaceProps {
  preset: ExercisePitchPreset;
  dimensions: ExercisePitchDimensions;
  reference: ExercisePitchDimensions;
  goalSize: ExerciseGoalSize;
  style: ExercisePitchStyle;
}

export type BallComponent = (props: { radius: number; castShadow?: boolean }) => React.JSX.Element;
