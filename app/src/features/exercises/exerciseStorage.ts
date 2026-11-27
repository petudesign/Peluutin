import type { ExerciseDraft } from "./exerciseTypes";
import { storedListLostItems } from "../../storage.ts";
import { isRecord } from "../../validation.ts";
import { normalizeExerciseDraft } from "./exerciseDraft.ts";
import { preserveUnreadable, readStorage, removeStorage, writeStorage } from "../../data/safeStorage.ts";

export const EXERCISE_DRAFT_STORAGE_KEY = "peluutin-exercise-draft-v1";
export const EXERCISE_LIBRARY_STORAGE_KEY = "peluutin-exercise-library-v1";

export interface SavedExercise {
  id: string;
  teamId: string;
  name: string;
  draft: ExerciseDraft;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseBackupData {
  drafts: Record<string, ExerciseDraft>;
  savedExercises: SavedExercise[];
}

function parseSavedExercise(value: unknown): SavedExercise | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.teamId !== "string" ||
    typeof value.name !== "string" ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  )
    return null;
  const draft = normalizeExerciseDraft(value.draft);
  return (
    draft && {
      id: value.id,
      teamId: value.teamId,
      name: value.name,
      draft,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    }
  );
}

const parseSavedExercises = (value: unknown): SavedExercise[] =>
  Array.isArray(value) ? value.map(parseSavedExercise).filter((item): item is SavedExercise => item !== null) : [];

export function readStoredExerciseDraft(teamId: string): ExerciseDraft | null {
  const key = `${EXERCISE_DRAFT_STORAGE_KEY}-${teamId}`;
  const raw = readStorage(key);
  if (raw === null) return null;
  let draft: ExerciseDraft | null = null;
  try {
    draft = normalizeExerciseDraft(JSON.parse(raw));
  } catch {
    draft = null;
  }
  // Autosave would replace an unreadable draft with a new one, so keep the original first.
  if (!draft) preserveUnreadable(key, raw);
  return draft;
}

export function writeStoredExerciseDraft(teamId: string, draft: ExerciseDraft): void {
  writeStorage(`${EXERCISE_DRAFT_STORAGE_KEY}-${teamId}`, JSON.stringify(draft));
}

export function loadSavedExercises(): SavedExercise[] {
  const raw = readStorage(EXERCISE_LIBRARY_STORAGE_KEY);
  let exercises: SavedExercise[] = [];
  try {
    const value: unknown = JSON.parse(raw || "[]");
    exercises = parseSavedExercises(value);
  } catch {
    exercises = [];
  }
  if (storedListLostItems(raw, exercises.length)) preserveUnreadable(EXERCISE_LIBRARY_STORAGE_KEY, raw!);
  return exercises;
}

export function saveSavedExercises(exercises: SavedExercise[]): void {
  writeStorage(EXERCISE_LIBRARY_STORAGE_KEY, JSON.stringify(exercises));
}

export function exerciseDraftContentKey(draft: ExerciseDraft): string {
  return JSON.stringify({
    court: draft.court,
    name: draft.name,
    notes: draft.notes,
    exerciseTheme: draft.exerciseTheme || "",
    coachingPoints: draft.coachingPoints || "",
    keyQuestions: draft.keyQuestions || "",
    markers: draft.markers,
    paths: draft.paths,
    annotations: draft.annotations,
    goalSize: draft.goalSize,
    pitchPreset: draft.pitchPreset,
    pitchOrientation: draft.pitchOrientation,
    pitchStyle: draft.pitchStyle,
  });
}

export function collectExerciseBackup(teamIds: string[]): ExerciseBackupData {
  const drafts: Record<string, ExerciseDraft> = {};
  teamIds.forEach((teamId) => {
    const draft = readStoredExerciseDraft(teamId);
    if (draft) drafts[teamId] = draft;
  });
  return { drafts, savedExercises: loadSavedExercises() };
}

/** Reads the exercises part of a backup file, leaving out anything that is not a usable exercise. */
export function parseExerciseBackup(value: unknown): ExerciseBackupData {
  const data = isRecord(value) ? value : {};
  const drafts: ExerciseBackupData["drafts"] = {};
  if (isRecord(data.drafts)) {
    Object.entries(data.drafts).forEach(([teamId, item]) => {
      const draft = normalizeExerciseDraft(item);
      if (draft) drafts[teamId] = draft;
    });
  }
  return { drafts, savedExercises: parseSavedExercises(data.savedExercises) };
}

export function restoreExerciseBackup(data: ExerciseBackupData): void {
  const draftKeys: string[] = [];
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(`${EXERCISE_DRAFT_STORAGE_KEY}-`) && !key.endsWith("-unreadable")) draftKeys.push(key);
    }
  } catch {
    /* Storage is unavailable; the writes below report it. */
  }
  draftKeys.forEach(removeStorage);
  Object.entries(data.drafts).forEach(([teamId, draft]) => writeStoredExerciseDraft(teamId, draft));
  saveSavedExercises(data.savedExercises);
}
