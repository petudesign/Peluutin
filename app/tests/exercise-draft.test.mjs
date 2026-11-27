import assert from "node:assert/strict";
import test from "node:test";
import { normalizeExerciseDraft } from "../src/features/exercises/exerciseDraft.ts";
import { parseExerciseBackup } from "../src/features/exercises/exerciseStorage.ts";
import { createId } from "../src/ids.ts";

const minimal = { markers: [{ id: "p1", kind: "player", name: "Aino", x: 0, z: 0 }], paths: [] };

test("fills in missing draft settings with defaults", () => {
  const draft = normalizeExerciseDraft(minimal);
  assert.equal(draft.name, "Nimetön harjoite");
  assert.equal(draft.goalSize, "youth");
  assert.equal(draft.pitchOrientation, "landscape");
  assert.deepEqual(draft.annotations, []);
  assert.equal(draft.markers[0].role, "midfielder");
});

test("rejects values that are not drafts", () => {
  assert.equal(normalizeExerciseDraft(null), null);
  assert.equal(normalizeExerciseDraft([]), null);
  assert.equal(normalizeExerciseDraft({ markers: "x", paths: [] }), null);
});

test("leaves out broken items and paths to missing markers", () => {
  const draft = normalizeExerciseDraft({
    ...minimal,
    markers: [...minimal.markers, { id: "bad", kind: "cone", x: "1", z: 0 }],
    paths: [{ id: "r1", kind: "run", fromId: "p1", toPoint: { x: 1, z: 1 } }, { id: "r2", kind: "run", fromId: "ghost", toPoint: { x: 1, z: 1 } }],
    annotations: [{ id: "a1", kind: "text", color: "#fff", text: "Hei", points: [{ x: 0, z: 0 }] }, { id: "a2", kind: "text", points: [{ x: "0" }] }],
  });
  assert.deepEqual(draft.markers.map((marker) => marker.id), ["p1"]);
  assert.deepEqual(draft.paths.map((path) => path.id), ["r1"]);
  assert.deepEqual(draft.annotations.map((item) => item.id), ["a1"]);
});

test("restores backup drafts that the planner can open, even with missing settings", () => {
  const backup = parseExerciseBackup({
    drafts: { "team-1": minimal, "team-2": { markers: "broken" } },
    savedExercises: [{ id: "e1", teamId: "team-1", name: "Harjoite", draft: minimal, createdAt: "x", updatedAt: "y" }, { id: "e2" }],
  });
  assert.deepEqual(Object.keys(backup.drafts), ["team-1"]);
  assert.deepEqual(backup.savedExercises.map((item) => item.id), ["e1"]);
});

test("creates distinct ids even within one millisecond", () => {
  const ids = new Set(Array.from({ length: 1000 }, () => createId("team")));
  assert.equal(ids.size, 1000);
  assert.match([...ids][0], /^team-/);
});
