import { parseActiveMatch, parseScheduledMatches, parseTeams, storedListLostItems, storedTeamsLostData } from "../storage";
import { preserveUnreadable, readStorage, removeStorage, writeStorage } from "./safeStorage";
import type { ActiveMatch, Formation, ScheduledMatch, Sport, Team } from "../types";
import { SPORTS } from "../sports";

const TEAMS_KEY = "vaihtopeli-teams";
const ACTIVE_MATCH_KEY = "peluutin-active-match";
const SCHEDULED_MATCHES_KEY = "peluutin-scheduled-matches";
type StoredActiveMatches = Partial<Record<Sport, ActiveMatch>> & { legacy?: ActiveMatch };

export const matchRepository = {
  loadTeams(defaultFormations: Formation[]): Team[] {
    const raw = readStorage(TEAMS_KEY);
    const teams = parseTeams(raw, defaultFormations);
    // The app saves the parsed teams straight back, so anything parsing dropped would be lost for good.
    if (raw !== null && storedTeamsLostData(raw, teams)) preserveUnreadable(TEAMS_KEY, raw);
    return teams;
  },

  saveTeams(teams: Team[]): void {
    writeStorage(TEAMS_KEY, JSON.stringify(teams));
  },

  loadActiveMatch(sport?: Sport, teamIds?: string[]): ActiveMatch | null {
    const raw = readStorage(ACTIVE_MATCH_KEY);
    if (!sport) return parseActiveMatch(raw);
    try {
      const value: unknown = JSON.parse(raw || "null");
      const isStoredMatches = value && typeof value === "object" && !Array.isArray(value)
        && (SPORTS.some((item) => item.id in value) || "legacy" in value);
      if (isStoredMatches) {
        const matches = value as StoredActiveMatches;
        const storedMatch = parseActiveMatch(JSON.stringify(matches[sport] || null));
        if (storedMatch) return storedMatch;
        const legacy = parseActiveMatch(JSON.stringify(matches.legacy || null));
        return legacy && (!teamIds || teamIds.includes(legacy.teamId)) ? legacy : null;
      }
      const legacy = parseActiveMatch(raw);
      return legacy && (!teamIds || teamIds.includes(legacy.teamId)) ? legacy : null;
    } catch { return null; }
  },

  saveActiveMatch(match: ActiveMatch | null, sport: Sport): void {
    let matches: StoredActiveMatches = {};
    try {
      const value: unknown = JSON.parse(readStorage(ACTIVE_MATCH_KEY) || "null");
      if (value && typeof value === "object" && !Array.isArray(value) && "teamId" in value) {
        const legacy = parseActiveMatch(JSON.stringify(value));
        if (legacy) matches.legacy = legacy;
      } else if (value && typeof value === "object" && !Array.isArray(value)) {
        const stored = value as StoredActiveMatches;
        matches = { legacy: stored.legacy };
        SPORTS.forEach((item) => { if (stored[item.id]) matches[item.id] = stored[item.id]; });
      }
    } catch { /* discard malformed active-match data */ }
    if (match) {
      matches[sport] = match;
      if (matches.legacy?.teamId === match.teamId) delete matches.legacy;
    }
    else delete matches[sport];
    if (SPORTS.some((item) => matches[item.id]) || matches.legacy) writeStorage(ACTIVE_MATCH_KEY, JSON.stringify(matches));
    else removeStorage(ACTIVE_MATCH_KEY);
  },

  loadScheduledMatches(): ScheduledMatch[] {
    const raw = readStorage(SCHEDULED_MATCHES_KEY);
    const matches = parseScheduledMatches(raw);
    if (storedListLostItems(raw, matches.length)) preserveUnreadable(SCHEDULED_MATCHES_KEY, raw!);
    return matches;
  },

  saveScheduledMatches(matches: ScheduledMatch[]): void {
    writeStorage(SCHEDULED_MATCHES_KEY, JSON.stringify(matches));
  },
};
