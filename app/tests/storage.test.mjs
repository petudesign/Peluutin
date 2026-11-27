import test from "node:test";
import assert from "node:assert/strict";
import { parseActiveMatch, parseScheduledMatches, parseTeams } from "../src/storage.ts";

const fallbackFormations = [{ id: "8-2–2–3", name: "2–2–3", teamSize: 8, slots: [] }];

test("rejects malformed browser storage without throwing", () => {
  assert.deepEqual(parseTeams("{bad json", fallbackFormations), []);
  assert.equal(parseActiveMatch(JSON.stringify({ teamId: "team-1" })), null);
});

test("bounds stored names and player numbers", () => {
  const [team] = parseTeams(JSON.stringify([{
    id: "team-1",
    name: `  ${"A".repeat(80)}  `,
    players: [{ id: 1, name: ` ${"B".repeat(80)} `, number: 400 }],
  }]), fallbackFormations);

  assert.equal(team.name.length, 60);
  assert.equal(team.players[0].name.length, 60);
  assert.equal(team.players[0].number, 99);
  assert.equal(team.formations, fallbackFormations);
});

test("accepts a valid paused active match", () => {
  const match = {
    scheduledMatchId: "scheduled-1",
    teamId: "team-1",
    opponent: " Testi ",
    venue: "home",
    activePlayerIds: [1],
    lineup: [1],
    score: [1, 0],
    seconds: 120,
    formation: "2–2–3",
    minutes: { 1: 120 },
    goals: { 1: 1 },
  };

  const parsed = parseActiveMatch(JSON.stringify(match));
  assert.equal(parsed.opponent, "Testi");
  assert.equal(parsed.scheduledMatchId, "scheduled-1");
});

test("stores up to three formations for each supported team size", () => {
  const formations = [
    [5, "5a"], [5, "5b"], [5, "5c"], [5, "5d"],
    [8, "8a"], [8, "8b"], [8, "8c"], [8, "8d"],
    [11, "11a"], [11, "11b"], [11, "11c"], [11, "11d"],
  ].map(([teamSize, id]) => ({ id, name: id, teamSize, slots: [] }));
  const [team] = parseTeams(JSON.stringify([{
    id: "team-1",
    name: "Testijoukkue",
    players: [],
    formations,
  }]), fallbackFormations);

  assert.deepEqual(team.formations.map(({ id }) => id), ["5a", "5b", "5c", "8a", "8b", "8c", "11a", "11b", "11c"]);
});

test("restores valid field units and removes missing or duplicate players", () => {
  const [team] = parseTeams(JSON.stringify([{
    id: "team-1",
    name: "Futsal",
    sport: "futsal",
    players: [{ id: 1, name: "A" }, { id: 2, name: "B" }],
    fieldUnits: [
      { id: "unit-1", name: " Ykkönen ", playerIds: [1, 1, 2, 99] },
      { id: "empty", name: "Tyhjä", playerIds: [99] },
    ],
  }]), fallbackFormations);

  assert.deepEqual(team.fieldUnits, [{ id: "unit-1", name: "Ykkönen", playerIds: [1, 2] }]);
});

test("keeps valid scheduled matches in chronological order", () => {
  const matches = [
    { id: "later", scheduledAt: "2026-08-24T18:00:00.000Z", teamId: "team-1", opponent: "B", venue: "away", formation: "8-a", activePlayerIds: [1], lineup: [1] },
    { id: "first", scheduledAt: "2026-08-23T10:00:00.000Z", teamId: "team-1", opponent: " A ", venue: "home", formation: "8-a", activePlayerIds: [1], lineup: [1] },
  ];
  const parsed = parseScheduledMatches(JSON.stringify(matches));
  assert.deepEqual(parsed.map(({ id }) => id), ["first", "later"]);
  assert.equal(parsed[0].opponent, "A");
});

test("trusts the stored slots when a formation's team size disagrees with them", () => {
  const slots = Array.from({ length: 11 }, () => ["P", 50, 50]);
  const [team] = parseTeams(JSON.stringify([{ id: "team-1", name: "FC", players: [], formations: [{ id: "x", name: "4–4–2", teamSize: 8, slots }] }]), fallbackFormations);
  assert.equal(team.formations[0].teamSize, 11);
});

test("notices when parsing stored teams would drop data", async () => {
  const { storedTeamsLostData, storedListLostItems } = await import("../src/storage.ts");
  const valid = [{ id: "team-1", name: "A", players: [{ id: 1, name: "P", number: 1 }], history: [] }];
  const raw = JSON.stringify(valid);
  assert.equal(storedTeamsLostData(raw, parseTeams(raw, fallbackFormations)), false);
  assert.equal(storedTeamsLostData(null, []), false);
  assert.equal(storedTeamsLostData("{bad json", []), true);

  const badPlayer = JSON.stringify([{ ...valid[0], players: [...valid[0].players, { id: 2 }] }]);
  assert.equal(storedTeamsLostData(badPlayer, parseTeams(badPlayer, fallbackFormations)), true);

  const badHistory = JSON.stringify([{ ...valid[0], history: [{ id: "m1" }] }]);
  assert.equal(storedTeamsLostData(badHistory, parseTeams(badHistory, fallbackFormations)), true);

  const badTeam = JSON.stringify([...valid, { id: 5 }]);
  assert.equal(storedTeamsLostData(badTeam, parseTeams(badTeam, fallbackFormations)), true);

  assert.equal(storedListLostItems("[1,2]", 2), false);
  assert.equal(storedListLostItems("[1,2]", 1), true);
  assert.equal(storedListLostItems("nope", 0), true);
});
