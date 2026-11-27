import { useEffect, useState } from "react";
import {
  ArrowRight,
  Circle,
  CircleDot,
  Goal,
  Maximize2,
  Minimize2,
  Pencil,
  PersonStanding,
  Rows3,
  Scaling,
  Slash,
  Square,
  TrafficCone,
  Triangle,
} from "lucide-react";
import type { Team } from "../../../types";
import { exerciseCourtForSport, getExerciseCourt, type ExerciseEquipmentTool } from "../exerciseCourts";
import { readStoredExerciseDraft } from "../exerciseStorage";
import {
  type ExerciseDraft,
  type ExerciseShotStyle,
  type ExerciseGoalSize,
  type ExerciseMarker,
  type ExercisePlayerRole,
  type ExerciseTool,
} from "../exerciseTypes";

export interface ExercisePlannerProps {
  team: Team;
  theme: "light" | "dark";
  shared?: boolean;
  onBack: () => void;
  onToggleTheme: () => void;
}

// Phones view and play exercises but do not edit them; tablets and larger screens get the editor.
export const VIEW_ONLY_QUERY = "(max-width: 720px), (max-height: 500px)";

export function useViewOnly() {
  const [viewOnly, setViewOnly] = useState(() => window.matchMedia(VIEW_ONLY_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(VIEW_ONLY_QUERY);
    const update = () => setViewOnly(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return viewOnly;
}
export type ToolMenu = "player" | "element" | "pitch" | "route" | "shape" | null;

// How far past a lane's edge the pointer must go before a dragged route moves to the next lane.
export const LANE_SLACK_PX = 10;
// The finishes offered after a pass, quickest first, and how soon after the catch an existing shot counts as its finish.
export const FINISH_STYLES: ExerciseShotStyle[] = ["dunk", "layup", "jump"],
  FINISH_WINDOW_MS = 500;
export const SHOOT_AT_HOOP_HINT = "Napsauta koria, johon heitetään";
export const TOOL_SIDE_KEY = "peluutin-exercise-tool-side";
export const HIDE_NAMES_KEY = "peluutin-exercise-hide-names";
export const DRAW_TOOLS: ExerciseTool[] = ["draw", "line", "arrow", "rectangle", "circle"];
export const DRAW_COLORS = ["#f6b323", "#f25f54", "#4c9ee8", "#45b77b", "#ffffff"];
export const SHAPE_ITEMS: Array<{ tool: ExerciseTool; label: string; icon: typeof Pencil }> = [
  { tool: "draw", label: "Vapaa piirto", icon: Pencil },
  { tool: "line", label: "Suora viiva", icon: Slash },
  { tool: "arrow", label: "Nuoli", icon: ArrowRight },
  { tool: "rectangle", label: "Suorakulmio", icon: Square },
  { tool: "circle", label: "Ympyrä", icon: Circle },
];
export const GOAL_SIZE_ITEMS: Array<{ value: ExerciseGoalSize; label: string; icon: typeof Goal }> = [
  { value: "small", label: "Pieni", icon: Minimize2 },
  { value: "youth", label: "Juniori", icon: Scaling },
  { value: "full", label: "Iso", icon: Maximize2 },
];

export function BenchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 8h18v4H3z" />
      <path d="M6 12v5m12-5v5M4 17h4m8 0h4" />
    </svg>
  );
}

export const EQUIPMENT_ITEMS: Array<{
  tool: ExerciseEquipmentTool;
  label: string;
  detail: string;
  icon: (props: { size?: number }) => React.ReactNode;
}> = [
  { tool: "ball", label: "Pallo", detail: "Lisää kentälle", icon: CircleDot },
  { tool: "cone", label: "Tötsä", detail: "Matala merkki", icon: Triangle },
  { tool: "tall-cone", label: "Kartio", detail: "Korkea kartio", icon: TrafficCone },
  { tool: "bench", label: "Penkki", detail: "Pitkä vaihtopenkki", icon: BenchIcon },
  { tool: "ladder", label: "Tikkaat", detail: "Maahan asetettavat", icon: Rows3 },
  { tool: "dummy", label: "Harjoitusnukke", detail: "Muuri ja vastus", icon: PersonStanding },
];

export function formatTimelineTime(milliseconds: number) {
  const totalTenths = Math.max(0, Math.round(milliseconds / 100));
  const minutes = Math.floor(totalTenths / 600),
    seconds = Math.floor(totalTenths / 10) % 60,
    tenths = totalTenths % 10;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")},${tenths}`;
}

export function formatTimelineDuration(milliseconds: number) {
  const seconds = Math.max(0, milliseconds) / 1000;
  return `${seconds.toFixed(1).replace(".", ",")} s`;
}

export function seedDraft(team: Team): ExerciseDraft {
  const names = team.players.map((player) => ({ name: player.name, number: player.number }));
  const fallback = ["Aino", "Leo", "Sofia", "Miro", "Eeli", "Noel"];
  const spots: Array<[number, number]> = [
    [-3.6, 2.2],
    [-1.4, 1.2],
    [-3.2, -1.2],
    [2.8, 2],
    [1.3, 0.6],
    [3.3, -1.5],
  ];
  const ownRoles: ExercisePlayerRole[] = ["defender", "midfielder", "attacker"];
  const markers: ExerciseMarker[] = spots.map(([x, z], index) => ({
    id: `player-${index + 1}`,
    kind: "player",
    team: index < 3 ? "blue" : "red",
    role: index < 3 ? ownRoles[index] : "midfielder",
    name: names[index]?.name || fallback[index],
    number: names[index]?.number || index + 1,
    x,
    z,
  }));
  const court = getExerciseCourt(exerciseCourtForSport(team.sport));
  return {
    court: court.id,
    name: "Syöttö ja liike",
    notes: "",
    exerciseTheme: "",
    coachingPoints: "",
    keyQuestions: "",
    markers,
    paths: [{ id: "path-1", kind: "pass", fromId: "player-2", toId: "player-3" }],
    annotations: [],
    goalSize: "youth",
    pitchPreset: court.presets[0].id,
    pitchOrientation: "landscape",
    pitchStyle: court.defaultStyle,
    updatedAt: new Date().toISOString(),
  };
}

export function loadDraft(team: Team): ExerciseDraft {
  return readStoredExerciseDraft(team.id) ?? seedDraft(team);
}
