import { getExerciseCourt, isExerciseCourtId } from "./exerciseCourts.ts";
import {
  isExercisePathValid,
  normalizeExercisePlayerRole,
  normalizeExerciseTimeline,
  type ExerciseAnnotation,
  type ExerciseDraft,
  type ExerciseGoalSize,
  type ExerciseMarker,
  type ExercisePassStyle,
  type ExercisePath,
  type ExercisePitchOrientation,
  type ExerciseShotStyle,
} from "./exerciseTypes.ts";
import { isFiniteNumber, isRecord, oneOf, optionalNumber, optionalString } from "../../validation.ts";

const MARKER_KINDS: readonly ExerciseMarker["kind"][] = [
  "player",
  "ball",
  "cone",
  "tall-cone",
  "bench",
  "ladder",
  "dummy",
  "goal",
];
const PATH_KINDS: readonly ExercisePath["kind"][] = ["pass", "run", "dribble", "shot"];
const ANNOTATION_KINDS: readonly ExerciseAnnotation["kind"][] = [
  "text",
  "draw",
  "line",
  "arrow",
  "rectangle",
  "circle",
];
const GOAL_SIZES: readonly ExerciseGoalSize[] = ["small", "youth", "full"];
const PASS_STYLES: readonly ExercisePassStyle[] = ["direct", "lob", "bounce"];
const SHOT_STYLES: readonly ExerciseShotStyle[] = ["jump", "layup", "dunk"];
const ORIENTATIONS: readonly ExercisePitchOrientation[] = ["landscape", "portrait"];

const parsePoint = (value: unknown): { x: number; z: number } | null =>
  isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.z) ? { x: value.x, z: value.z } : null;

// Only known fields are kept, so a value of the wrong type never reaches rendering.
function parseMarker(value: unknown): ExerciseMarker | null {
  if (!isRecord(value) || typeof value.id !== "string" || !isFiniteNumber(value.x) || !isFiniteNumber(value.z))
    return null;
  const kind = oneOf(value.kind, MARKER_KINDS);
  if (!kind) return null;
  const marker: ExerciseMarker = {
    id: value.id,
    kind,
    team: oneOf(value.team, ["blue", "red"] as const),
    color: optionalString(value.color),
    name: typeof value.name === "string" ? value.name : "",
    number: optionalNumber(value.number),
    x: value.x,
    z: value.z,
    rotation: optionalNumber(value.rotation),
  };
  if (kind === "player") marker.role = normalizeExercisePlayerRole(value.role as ExerciseMarker["role"]);
  else if (value.role === "field") marker.role = "field";
  if (kind === "goal") marker.goalSize = oneOf(value.goalSize, GOAL_SIZES) ?? "youth";
  return marker;
}

function parsePath(value: unknown): ExercisePath | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.fromId !== "string") return null;
  const kind = oneOf(value.kind, PATH_KINDS);
  if (!kind) return null;
  return {
    id: value.id,
    kind,
    fromId: value.fromId,
    toId: optionalString(value.toId),
    toPoint: parsePoint(value.toPoint) ?? undefined,
    startMs: optionalNumber(value.startMs),
    timelineLane: optionalNumber(value.timelineLane),
    durationMs: optionalNumber(value.durationMs),
    phase: optionalNumber(value.phase),
    curve: optionalNumber(value.curve),
    passStyle: oneOf(value.passStyle, PASS_STYLES),
    shotStyle: oneOf(value.shotStyle, SHOT_STYLES),
  };
}

function parseAnnotation(value: unknown): ExerciseAnnotation | null {
  if (!isRecord(value) || typeof value.id !== "string" || !Array.isArray(value.points)) return null;
  const kind = oneOf(value.kind, ANNOTATION_KINDS);
  const points = value.points.map(parsePoint);
  if (!kind || !points.length || points.some((point) => point === null)) return null;
  return {
    id: value.id,
    kind,
    color: typeof value.color === "string" ? value.color : "#ffffff",
    width: oneOf(value.width, [1, 2, 3] as const),
    text: optionalString(value.text),
    points: points as Array<{ x: number; z: number }>,
  };
}

const withoutUndefined = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;

const parseList = <T extends object>(value: unknown, parse: (item: unknown) => T | null): T[] =>
  Array.isArray(value)
    ? value
        .map(parse)
        .filter((item): item is T => item !== null)
        .map(withoutUndefined)
    : [];

/**
 * Turns a draft read from browser storage, a backup file or a shared link into one the planner can render.
 * Missing settings get their defaults and broken markers, paths and annotations are left out.
 * Returns null when the value is not a draft at all.
 */
export function normalizeExerciseDraft(value: unknown): ExerciseDraft | null {
  if (!isRecord(value) || !Array.isArray(value.markers) || !Array.isArray(value.paths)) return null;
  const court = getExerciseCourt(isExerciseCourtId(value.court) ? value.court : undefined);
  const markers = parseList(value.markers, parseMarker);
  const paths = parseList(value.paths, parsePath).filter((path) => isExercisePathValid(path, markers));
  return withoutUndefined({
    court: isExerciseCourtId(value.court) ? value.court : undefined,
    name: typeof value.name === "string" ? value.name : "Nimetön harjoite",
    notes: typeof value.notes === "string" ? value.notes : "",
    exerciseTheme: typeof value.exerciseTheme === "string" ? value.exerciseTheme : "",
    coachingPoints: typeof value.coachingPoints === "string" ? value.coachingPoints : "",
    keyQuestions: typeof value.keyQuestions === "string" ? value.keyQuestions : "",
    markers,
    paths: normalizeExerciseTimeline(paths, markers, court.pace),
    annotations: parseList(value.annotations, parseAnnotation),
    goalSize: oneOf(value.goalSize, GOAL_SIZES) ?? "youth",
    pitchPreset: court.presets.find((preset) => preset.id === value.pitchPreset)?.id ?? court.presets[0].id,
    pitchOrientation: oneOf(value.pitchOrientation, ORIENTATIONS) ?? "landscape",
    pitchStyle: court.styles.find((style) => style.id === value.pitchStyle)?.id ?? court.defaultStyle,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
  });
}
