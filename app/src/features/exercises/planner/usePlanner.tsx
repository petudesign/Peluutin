import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getExerciseCourt, getExerciseHoops } from "../exerciseCourts";
import {
  exerciseDraftContentKey,
  loadSavedExercises,
  saveSavedExercises,
  writeStoredExerciseDraft,
  type SavedExercise,
} from "../exerciseStorage";
import { createExerciseShareDraft, decodeExerciseShare, encodeExerciseShareCompressed } from "../exerciseSharing";
import { downloadExerciseImage } from "../exerciseImageExport";
import { readStorage } from "../../../data/safeStorage";
import { createId } from "../../../ids";
import {
  buildExerciseTimeline,
  canAddTeamPlayer,
  canTargetExercisePath,
  createExerciseMarkerCopy,
  getNextExercisePathStartMs,
  isExerciseBallPath,
  normalizeExerciseTimeline,
  removeExerciseLayer,
  setExercisePathDurationMs,
  setExercisePathStartMs,
  snapExerciseShotsToHoops,
  assignExerciseTimelineLanes,
  compactExerciseTimelineLanes,
  type ExerciseAnnotation,
  type ExerciseDraft,
  type ExerciseShotStyle,
  type ExerciseGoalSize,
  type ExerciseLayerKind,
  type ExerciseMarker,
  type ExercisePath,
  type ExerciseTool,
  type ExerciseView,
} from "../exerciseTypes";
import {
  DRAW_COLORS,
  DRAW_TOOLS,
  ExercisePlannerProps,
  FINISH_WINDOW_MS,
  HIDE_NAMES_KEY,
  LANE_SLACK_PX,
  SHOOT_AT_HOOP_HINT,
  TOOL_SIDE_KEY,
  ToolMenu,
  loadDraft,
  useViewOnly,
} from "./shared";

/** All state and handlers of the exercise planner; the views receive the parts they use. */
export function usePlanner({ team, theme, shared = false, onBack, onToggleTheme }: ExercisePlannerProps) {
  const [draft, setDraft] = useState(() => loadDraft(team));
  const viewOnly = useViewOnly() && !shared;
  const [viewing, setViewing] = useState(false);
  const wasViewOnly = useRef(viewOnly);
  useEffect(() => {
    if (!shared) return;
    let active = true;
    decodeExerciseShare(window.location.hash).then((sharedDraft) => {
      if (active && sharedDraft) setDraft(sharedDraft);
    });
    return () => {
      active = false;
    };
  }, [shared, team]);
  const [view, setView] = useState<ExerciseView>(() => (shared ? "2d" : "3d"));
  const [tool, setTool] = useState<ExerciseTool>("select");
  const [openMenu, setOpenMenu] = useState<ToolMenu>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds.at(-1) ?? null;
  const setSelectedId = useCallback((id: string | null) => setSelectedIds(id ? [id] : []), []);
  const [selectedAnnotationIds, setSelectedAnnotationIds] = useState<string[]>([]);
  const selectedAnnotationId = selectedAnnotationIds.length === 1 ? selectedAnnotationIds[0] : null;
  const setSelectedAnnotationId = useCallback((id: string | null) => setSelectedAnnotationIds(id ? [id] : []), []);
  const selectedElementCount = selectedIds.length + selectedAnnotationIds.length;
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [routesOpen, setRoutesOpen] = useState(false);
  const [hideNames, setHideNames] = useState(() => shared || readStorage(HIDE_NAMES_KEY) !== "false");
  const [playing, setPlaying] = useState(false);
  const [playbackStartedAt, setPlaybackStartedAt] = useState(0);
  const [playbackElapsedMs, setPlaybackElapsedMs] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1);
  const [shareLabel, setShareLabel] = useState("Kopioi jakolinkki");
  const [imageExportLabel, setImageExportLabel] = useState("Lataa kuvana (PNG)");
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [sportMenuOpen, setSportMenuOpen] = useState(false);
  const sportMenuRef = useRef<HTMLDivElement>(null);
  // The sport menu closes on a tap outside it or on Escape, like any dropdown.
  useEffect(() => {
    if (!sportMenuOpen) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent ? event.key === "Escape" : !sportMenuRef.current?.contains(event.target as Node)
      )
        setSportMenuOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [sportMenuOpen]);
  const [shareWithoutNames, setShareWithoutNames] = useState(true);
  const [exportHideNames, setExportHideNames] = useState(false);
  const drawingId = useRef<string | null>(null);
  const drawingGesture = useRef(false);
  const [canUndo, setCanUndo] = useState(false);
  const [ink, setInk] = useState("#f6b323");
  const [inkWidth, setInkWidth] = useState<1 | 2 | 3>(2);
  const [playerTeam, setPlayerTeam] = useState<"blue" | "red">("blue");
  const [playerColor, setPlayerColor] = useState(DRAW_COLORS[2]);
  const [pathError, setPathError] = useState("");
  const [toolSide, setToolSide] = useState<"left" | "right">(() =>
    readStorage(TOOL_SIDE_KEY) === "left" ? "left" : "right",
  );
  const history = useRef<ExerciseDraft[]>([]);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const copiedMarker = useRef<ExerciseMarker | null>(null);
  const pasteCount = useRef(0);
  const historyOpen = useRef(false);
  const historyGesture = useRef<string | null>(null);
  const historyTimer = useRef<number | null>(null);
  const timelineTrackRef = useRef<HTMLDivElement>(null);
  const [timelineDrag, setTimelineDrag] = useState<{
    pathId: string;
    pointerX: number;
    pointerY: number;
    initialStartMs: number;
    initialLane: number;
    laneCount: number;
  } | null>(null);
  const [timelineDropLane, setTimelineDropLane] = useState<number | null>(null);
  const timelineDragSideways = useRef(false),
    timelineDragLane = useRef(0);
  // A quick tap can lift the finger before the drag listeners are attached; the last release time lets a drag that has
  // already ended stop at once instead of following the next click anywhere on the page.
  const lastPointerUpAt = useRef(0),
    timelineGrabbedAt = useRef(0);
  useEffect(() => {
    const released = () => {
      lastPointerUpAt.current = performance.now();
    };
    window.addEventListener("pointerup", released, true);
    window.addEventListener("pointercancel", released, true);
    return () => {
      window.removeEventListener("pointerup", released, true);
      window.removeEventListener("pointercancel", released, true);
    };
  }, []);
  const [timelineTrim, setTimelineTrim] = useState<{
    pathId: string;
    pointerX: number;
    initialDurationMs: number;
  } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [clearRoutesOpen, setClearRoutesOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [savedExercises, setSavedExercises] = useState<SavedExercise[]>(() =>
    loadSavedExercises().filter((item) => item.teamId === team.id),
  );
  const [savedExerciseId, setSavedExerciseId] = useState<string | null>(
    () =>
      savedExercises.find((item) => exerciseDraftContentKey(item.draft) === exerciseDraftContentKey(draft))?.id || null,
  );
  const isSavedVersion = savedExercises.some(
    (item) => exerciseDraftContentKey(item.draft) === exerciseDraftContentKey(draft),
  );

  const selected = useMemo(
    () =>
      selectedElementCount === 1 && selectedIds.length === 1
        ? draft.markers.find((marker) => marker.id === selectedId) || null
        : null,
    [draft.markers, selectedId, selectedIds.length, selectedElementCount],
  );
  const selectedAnnotation = useMemo(
    () =>
      selectedElementCount === 1
        ? draft.annotations.find((annotation) => annotation.id === selectedAnnotationId) || null
        : null,
    [draft.annotations, selectedAnnotationId, selectedElementCount],
  );
  const selectedPath = useMemo(
    () => draft.paths.find((path) => path.id === selectedPathId) || null,
    [draft.paths, selectedPathId],
  );
  const court = getExerciseCourt(draft.court),
    pace = court.pace,
    shootsAtHoops = getExerciseHoops(draft.court, draft.pitchPreset).length > 0;
  // A shot into a basket flies its own arc, so it has no free target or curvature to edit.
  const shotAtHoop = shootsAtHoops && selectedPath?.kind === "shot" && Boolean(selectedPath.toPoint);
  // A lob, a bounce pass, a lay-up or a dunk is named after its kind on the timeline; the default kinds keep the route's name.
  const routeLabel = (path: ExercisePath) =>
    path.kind === "pass" && path.passStyle && path.passStyle !== "direct"
      ? (court.passStyles.find((style) => style.id === path.passStyle)?.label ?? routeLabels.pass)
      : path.kind === "shot" && path.shotStyle && path.shotStyle !== "jump"
        ? (court.shotStyles.find((style) => style.id === path.shotStyle)?.label ?? routeLabels.shot)
        : routeLabels[path.kind];
  const routeLabels = { pass: "Syöttö", run: "Juoksu", dribble: "Kuljetus", shot: court.shotLabel } as const;
  const teamLimit = !canAddTeamPlayer(draft.markers, playerTeam, court.maxPlayersPerTeam);
  const timeline = useMemo(
    () => buildExerciseTimeline(draft.paths, draft.markers, pace),
    [draft.markers, draft.paths, pace],
  );
  const timelineWindowMs = Math.max(6000, Math.ceil((timeline.totalMs + 1000) / 1000) * 1000);
  const timelineByPath = useMemo(
    () => new Map(timeline.entries.map((entry) => [entry.pathId, entry])),
    [timeline.entries],
  );
  // A pass to a player on a court with baskets can be finished in one tap: the receiver shoots, lays up or dunks at the
  // nearest basket right after the catch. A finish that already follows the catch is shown and changed instead of added.
  const passFinish = useMemo(() => {
    if (!shootsAtHoops || selectedPath?.kind !== "pass" || !selectedPath.toId) return null;
    const entry = timelineByPath.get(selectedPath.id);
    if (!entry?.to) return null;
    const arrival = entry.startMs + entry.durationMs,
      receiverId = selectedPath.toId;
    const existing = draft.paths.find(
      (path) =>
        path.kind === "shot" &&
        path.fromId === receiverId &&
        (timelineByPath.get(path.id)?.startMs ?? -1) >= arrival &&
        (timelineByPath.get(path.id)?.startMs ?? Infinity) <= arrival + FINISH_WINDOW_MS,
    );
    const hoops = getExerciseHoops(draft.court, draft.pitchPreset),
      catchAt = entry.to;
    const hoop = hoops.reduce(
      (best, item) =>
        Math.hypot(item.x - catchAt.x, item.z - catchAt.z) < Math.hypot(best.x - catchAt.x, best.z - catchAt.z)
          ? item
          : best,
      hoops[0],
    );
    return hoop ? { arrival, receiverId, existing, hoop } : null;
  }, [draft.court, draft.paths, draft.pitchPreset, selectedPath, shootsAtHoops, timelineByPath]);
  const finishPass = (style: ExerciseShotStyle) => {
    if (!passFinish) return;
    const shotStyle = style === "jump" ? undefined : style;
    if (passFinish.existing) {
      const id = passFinish.existing.id;
      updateDraft((current) => ({
        ...current,
        paths: current.paths.map((path) => (path.id === id ? { ...path, shotStyle } : path)),
      }));
      return;
    }
    const startMs = Math.ceil(passFinish.arrival / 50) * 50 + 50;
    updateDraft((current) => ({
      ...current,
      paths: [
        ...normalizeExerciseTimeline(current.paths, current.markers, pace),
        {
          id: createId("path"),
          kind: "shot",
          fromId: passFinish.receiverId,
          toPoint: { ...passFinish.hoop },
          startMs,
          shotStyle,
        },
      ],
    }));
  };
  // An empty lane always waits below the others, so a route can be moved onto a lane of its own. During a drag the number of
  // lanes is frozen: the timeline is anchored to the bottom of the screen, and a lane added mid-drag would push every lane
  // up under the pointer and send the route on to the next lane.
  const timelineLanes = useMemo(
    () => assignExerciseTimelineLanes(timeline.entries, draft.paths),
    [draft.paths, timeline.entries],
  );
  const shownTimelineLanes = Array.from(
    {
      length: timelineDrag
        ? Math.max(timelineDrag.laneCount, timelineLanes.length)
        : timelineLanes.length + (draft.paths.length ? 1 : 0),
    },
    (_, index) => timelineLanes[index] ?? [],
  );

  const updateDraft = useCallback((updater: (current: ExerciseDraft) => ExerciseDraft) => {
    // Shots are kept on the basket after every edit, so moving, resizing or switching courts never leaves one aimed at empty floor.
    const current = draftRef.current,
      next = snapExerciseShotsToHoops(updater(current));
    if (next === current) return;
    const gestureId = drawingGesture.current ? drawingId.current : null;
    if (gestureId ? historyGesture.current !== gestureId : !historyOpen.current) {
      historyGesture.current = gestureId;
      history.current = [...history.current, current].slice(-40);
      historyOpen.current = true;
    }
    if (historyTimer.current) window.clearTimeout(historyTimer.current);
    if (!gestureId)
      historyTimer.current = window.setTimeout(() => {
        historyOpen.current = false;
      }, 300);
    draftRef.current = next;
    setDraft(next);
  }, []);

  useEffect(() => {
    setCanUndo(history.current.length > 0);
  }, [draft]);

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setSelectedAnnotationId(null);
    setSelectedPathId(null);
    setEditingTextId(null);
  }, []);

  const undo = useCallback(() => {
    const previous = history.current.pop();
    if (!previous) return;
    historyOpen.current = false;
    if (historyTimer.current) window.clearTimeout(historyTimer.current);
    drawingId.current = null;
    drawingGesture.current = false;
    draftRef.current = previous;
    setDraft(previous);
    clearSelection();
  }, [clearSelection]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      undo();
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [undo]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase(),
        target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) return;
      if (key === "c") {
        const marker = draft.markers.find((item) => item.id === selectedId);
        if (!marker) return;
        event.preventDefault();
        copiedMarker.current = { ...marker };
        pasteCount.current = 0;
        return;
      }
      if (key !== "v" || !copiedMarker.current) return;
      event.preventDefault();
      const source = copiedMarker.current,
        sequence = pasteCount.current + 1;
      const copy = createExerciseMarkerCopy(
        draft.markers,
        source,
        sequence,
        createId(`${source.kind}-copy`),
        court.maxPlayersPerTeam,
      );
      if (!copy) {
        setPathError(`Joukkueen ${court.maxPlayersPerTeam} pelaajan raja on täynnä`);
        return;
      }
      pasteCount.current = sequence;
      updateDraft((current) => ({ ...current, markers: [...current.markers, copy] }));
      setPathError("");
      setSelectedAnnotationId(null);
      setSelectedPathId(null);
      setEditingTextId(null);
      setSelectedId(copy.id);
      setOpenMenu(null);
      setTool("select");
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [draft.markers, selectedId, updateDraft]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = (now - playbackStartedAt) * playbackSpeed;
      if (elapsed >= timeline.totalMs) {
        setPlaybackElapsedMs(timeline.totalMs);
        setPlaying(false);
        return;
      }
      setPlaybackElapsedMs(elapsed);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playbackSpeed, playbackStartedAt, playing, timeline.totalMs]);

  useEffect(() => {
    if (!timelineDrag) return;
    if (lastPointerUpAt.current >= timelineGrabbedAt.current) {
      setTimelineDrag(null);
      return;
    }
    timelineDragSideways.current = false;
    timelineDragLane.current = timelineDrag.initialLane;
    const move = (event: PointerEvent) => {
      const area = timelineTrackRef.current,
        width = area?.getBoundingClientRect().width;
      if (!area || !width) return;
      // A mostly vertical drag only changes the lane; the start time follows once the pointer has clearly moved sideways.
      const dx = event.clientX - timelineDrag.pointerX;
      if (Math.abs(dx) > 8) timelineDragSideways.current = true;
      const requested = timelineDragSideways.current
        ? timelineDrag.initialStartMs + (dx / width) * timelineWindowMs
        : timelineDrag.initialStartMs;
      // The lane is the one under the pointer, but the current lane holds until the pointer is clearly past its edge,
      // so a finger on a tablet does not flicker between lanes. The lanes shown stay fixed for the whole drag.
      const tracks = [...area.querySelectorAll<HTMLElement>(".exercise-timeline-track")];
      const current = tracks[timelineDragLane.current]?.getBoundingClientRect();
      if (!current || event.clientY < current.top - LANE_SLACK_PX || event.clientY > current.bottom + LANE_SLACK_PX) {
        const under = tracks.findIndex((track) => event.clientY < track.getBoundingClientRect().bottom);
        timelineDragLane.current = Math.min(timelineDrag.laneCount - 1, under < 0 ? tracks.length - 1 : under);
      }
      const lane = timelineDragLane.current;
      setTimelineDropLane(lane);
      updateDraft((current) => ({
        ...current,
        paths: setExercisePathStartMs(current.paths, timelineDrag.pathId, requested, current.markers, pace).map(
          (path) => (path.id === timelineDrag.pathId ? { ...path, timelineLane: lane } : path),
        ),
      }));
      setPlaying(false);
      setPlaybackElapsedMs(0);
    };
    // Dropping can leave a lane empty, so lanes are renumbered without gaps once the drag ends.
    // The release point counts too, so a quick flick that the browser reports with few moves still lands where it was dropped.
    const up = (event: PointerEvent) => {
      move(event);
      updateDraft((current) => {
        const paths = compactExerciseTimelineLanes(
          current.paths,
          buildExerciseTimeline(current.paths, current.markers, pace).entries,
        );
        return paths === current.paths ? current : { ...current, paths };
      });
      setTimelineDrag(null);
      setTimelineDropLane(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    window.addEventListener("pointercancel", up, { once: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [pace, timelineDrag, timelineWindowMs, updateDraft]);

  useEffect(() => {
    if (!timelineTrim) return;
    if (lastPointerUpAt.current >= timelineGrabbedAt.current) {
      setTimelineTrim(null);
      return;
    }
    const move = (event: PointerEvent) => {
      const width = timelineTrackRef.current?.getBoundingClientRect().width;
      if (!width) return;
      const requested =
        timelineTrim.initialDurationMs + ((event.clientX - timelineTrim.pointerX) / width) * timelineWindowMs;
      updateDraft((current) => ({
        ...current,
        paths: setExercisePathDurationMs(current.paths, timelineTrim.pathId, requested, current.markers, pace),
      }));
      setPlaying(false);
    };
    const up = () => setTimelineTrim(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    window.addEventListener("pointercancel", up, { once: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [timelineTrim, timelineWindowMs, updateDraft]);

  const seekTimeline = useCallback(
    (clientX: number) => {
      const rect = timelineTrackRef.current?.getBoundingClientRect();
      if (!rect?.width) return;
      const requested = ((clientX - rect.left) / rect.width) * timelineWindowMs;
      setPlaybackElapsedMs(Math.min(timeline.totalMs, Math.max(0, requested)));
    },
    [timeline.totalMs, timelineWindowMs],
  );

  useEffect(() => {
    if (!scrubbing) return;
    const move = (event: PointerEvent) => seekTimeline(event.clientX);
    const up = () => setScrubbing(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    window.addEventListener("pointercancel", up, { once: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [scrubbing, seekTimeline]);

  useEffect(() => {
    setPlaybackElapsedMs((current) => Math.min(current, timeline.totalMs));
  }, [timeline.totalMs]);

  useEffect(() => {
    setSavedExercises(loadSavedExercises().filter((item) => item.teamId === team.id));
    setSavedExerciseId(null);
  }, [team.id]);

  // Viewing on a phone swaps saved exercises into the draft, so the stored draft is restored when the editor returns.
  useEffect(() => {
    if (wasViewOnly.current && !viewOnly) {
      setDraft(loadDraft(team));
      setViewing(false);
    }
    wasViewOnly.current = viewOnly;
  }, [team, viewOnly]);

  useEffect(() => {
    if (shared || viewOnly) return;
    const timer = window.setTimeout(() => {
      writeStoredExerciseDraft(team.id, { ...draft, updatedAt: new Date().toISOString() });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft, shared, team.id, viewOnly]);

  const shareExercise = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}#harjoite=${await encodeExerciseShareCompressed(createExerciseShareDraft(draft, shareWithoutNames))}`;
      // The clipboard is refused without HTTPS or permission, and older browsers do not have it at all.
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setShareMenuOpen(false);
      setShareLabel("Linkki kopioitu");
      window.setTimeout(() => setShareLabel("Kopioi jakolinkki"), 1800);
    } catch {
      setShareLabel("Kopiointi epäonnistui");
      window.setTimeout(() => setShareLabel("Kopioi jakolinkki"), 2400);
    }
  };

  const exportExerciseImage = async () => {
    try {
      clearSelection();
      setPlaying(false);
      setPlaybackElapsedMs(0);
      const pitchCanvas = document.querySelector<HTMLCanvasElement>(".exercise-stage .exercise-canvas canvas");
      if (!pitchCanvas) throw new Error("Kenttäkuvaa ei löytynyt.");
      setImageExportLabel("Luodaan kuvaa…");
      setExportHideNames(shareWithoutNames);
      await downloadExerciseImage(draft, shareWithoutNames ? "" : team.name, pitchCanvas);
      setImageExportLabel("Kuva ladattu");
      window.setTimeout(() => {
        setShareMenuOpen(false);
        setImageExportLabel("Lataa kuvana (PNG)");
      }, 1200);
    } catch {
      setImageExportLabel("Kuvan luonti epäonnistui");
      window.setTimeout(() => setImageExportLabel("Lataa kuvana (PNG)"), 2400);
    } finally {
      setExportHideNames(false);
    }
  };

  const saveExercise = () => {
    const now = new Date().toISOString();
    const snapshot = { ...draft, updatedAt: now };
    const existing = savedExerciseId ? savedExercises.find((item) => item.id === savedExerciseId) : undefined;
    const entry: SavedExercise = existing
      ? { ...existing, name: snapshot.name, draft: snapshot, updatedAt: now }
      : {
          id: createId("exercise"),
          teamId: team.id,
          name: snapshot.name,
          draft: snapshot,
          createdAt: now,
          updatedAt: now,
        };
    const next = existing
      ? savedExercises.map((item) => (item.id === entry.id ? entry : item))
      : [entry, ...savedExercises];
    saveSavedExercises(next);
    setSavedExercises(next);
    setSavedExerciseId(entry.id);
    setDraft(snapshot);
  };

  const openSavedExercise = (item: SavedExercise) => {
    setDraft(item.draft);
    setSavedExerciseId(item.id);
    setLibraryOpen(false);
    clearSelection();
    setPlaying(false);
    setPlaybackElapsedMs(0);
  };

  const useSavedAsTemplate = (item: SavedExercise) => {
    const now = new Date().toISOString();
    setDraft({ ...item.draft, name: `${item.name} – kopio`, updatedAt: now });
    setSavedExerciseId(null);
    setLibraryOpen(false);
    clearSelection();
    setPlaying(false);
    setPlaybackElapsedMs(0);
  };

  const removeSavedExercise = (item: SavedExercise) => {
    if (!window.confirm(`Poistetaanko harjoite “${item.name}”?`)) return;
    const next = savedExercises.filter((saved) => saved.id !== item.id);
    saveSavedExercises(next);
    setSavedExercises(next);
    if (savedExerciseId === item.id) setSavedExerciseId(null);
  };

  const armTool = (nextTool: ExerciseTool) => {
    setPathError("");
    if (nextTool === "select" || nextTool === "text" || nextTool === "erase") setOpenMenu(null);
    setTool(nextTool);
  };
  const toggleMenu = (menu: Exclude<ToolMenu, null>) => {
    setPathError("");
    const opening = openMenu !== menu;
    setOpenMenu(opening ? menu : null);
    if (menu === "player") setTool(opening ? (playerTeam === "red" ? "player-red" : "player-blue") : "select");
    else if (opening && (tool === "player-blue" || tool === "player-red")) setTool("select");
  };
  const setPlayerTeamAndArm = (nextTeam: "blue" | "red") => {
    setPlayerTeam(nextTeam);
    setTool(nextTeam === "red" ? "player-red" : "player-blue");
  };

  const addMarker = (kind: ExerciseTool, x: number, z: number) => {
    const teamColor = kind === "player-red" ? "red" : "blue";
    if (
      (kind === "player-blue" || kind === "player-red") &&
      !canAddTeamPlayer(draft.markers, teamColor, court.maxPlayersPerTeam)
    )
      return;
    const id = createId(kind);
    const count = draft.markers.filter((marker) => marker.kind === "player").length + 1;
    const goalSize = kind.startsWith("goal-") ? (kind.slice(5) as ExerciseGoalSize) : null;
    const marker: ExerciseMarker = goalSize
      ? { id, kind: "goal", name: "Harjoitusmaali", goalSize, x, z, rotation: 0 }
      : kind === "ball"
        ? { id, kind: "ball", name: "Pallo", x, z }
        : kind === "cone"
          ? { id, kind: "cone", name: "Tötsä", x, z }
          : kind === "tall-cone"
            ? { id, kind: "tall-cone", name: "Kartio", x, z }
            : kind === "bench"
              ? { id, kind: "bench", name: "Penkki", x, z, rotation: 0 }
              : kind === "ladder"
                ? { id, kind: "ladder", name: "Tikkaat", x, z, rotation: 0 }
                : kind === "dummy"
                  ? { id, kind: "dummy", name: "Harjoitusnukke", x, z, rotation: 0 }
                  : {
                      id,
                      kind: "player",
                      team: teamColor,
                      role: "midfielder",
                      color: playerColor,
                      name: `Pelaaja ${count}`,
                      number: count,
                      x,
                      z,
                    };
    historyOpen.current = false;
    updateDraft((current) => ({ ...current, markers: [...current.markers, marker] }));
    clearSelection();
  };

  const selectMarker = (id: string | null, additive = false) => {
    if (!id) {
      clearSelection();
      return;
    }
    setSelectedAnnotationId(null);
    setSelectedPathId(null);
    setEditingTextId(null);
    if (tool === "erase") {
      updateDraft((current) => ({
        ...current,
        markers: current.markers.filter((marker) => marker.id !== id),
        paths: current.paths.filter((path) => path.fromId !== id && path.toId !== id),
      }));
      setSelectedId(null);
      return;
    }
    if (
      (tool === "pass" || tool === "run" || tool === "dribble" || tool === "shot") &&
      selectedId &&
      selectedId !== id
    ) {
      const from = draft.markers.find((marker) => marker.id === selectedId),
        to = draft.markers.find((marker) => marker.id === id);
      // On a court with baskets a shot is aimed by clicking a basket, never a player.
      if (tool === "shot" && shootsAtHoops) {
        setPathError(SHOOT_AT_HOOP_HINT);
        return;
      }
      if (!from || !to || !canTargetExercisePath(tool, from, to)) {
        setPathError(
          tool === "pass"
            ? "Valitse syötön kohteeksi pelaaja, pallo tai vapaa kenttäkohta"
            : tool === "shot"
              ? "Vedon voi kohdistaa maaliin tai vapaaseen kenttäkohtaan"
              : "Valitse reitin kohteeksi pelaaja, pallo tai vapaa kenttäkohta",
        );
        return;
      }
      const pathId = createId("path");
      updateDraft((current) => ({
        ...current,
        paths: [
          ...normalizeExerciseTimeline(current.paths, current.markers, pace),
          {
            id: pathId,
            kind: tool,
            fromId: selectedId,
            toId: id,
            startMs: getNextExercisePathStartMs(current.paths, current.markers, pace),
          },
        ],
      }));
      setPathError("");
      setSelectedId(null);
      setSelectedPathId(pathId);
      setTool("select");
      return;
    }
    setPathError("");
    if (tool === "select") {
      if (additive)
        setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
      else if (!selectedIds.includes(id)) setSelectedId(id);
      return;
    }
    setSelectedId(id);
  };

  const selectMarkerBox = (ids: string[], annotationIds: string[], additive: boolean) => {
    setSelectedAnnotationIds((current) => (additive ? [...new Set([...current, ...annotationIds])] : annotationIds));
    setSelectedPathId(null);
    setEditingTextId(null);
    setPathError("");
    setSelectedIds((current) => (additive ? [...new Set([...current, ...ids])] : ids));
  };

  const selectPath = (id: string) => {
    if (tool === "erase") {
      updateDraft((current) => ({ ...current, paths: current.paths.filter((path) => path.id !== id) }));
      if (selectedPathId === id) setSelectedPathId(null);
      return;
    }
    setSelectedId(null);
    setSelectedAnnotationId(null);
    setEditingTextId(null);
    setSelectedPathId(id);
    setTool("select");
    setOpenMenu(null);
    setRoutesOpen(false);
  };

  const selectAnnotation = (id: string) => {
    const annotation = draft.annotations.find((item) => item.id === id);
    setSelectedId(null);
    setSelectedPathId(null);
    setSelectedAnnotationId(id);
    setOpenMenu(null);
    setTool("select");
    setEditingTextId(annotation?.kind === "text" ? id : null);
  };

  const shootAtHoop = (hoop: { x: number; z: number }) => {
    if (tool !== "shot" || !selectedId) {
      setPathError("Valitse ensin heittäjä");
      return;
    }
    const pathId = createId("path"),
      shooterId = selectedId;
    updateDraft((current) => ({
      ...current,
      paths: [
        ...normalizeExerciseTimeline(current.paths, current.markers, pace),
        {
          id: pathId,
          kind: "shot",
          fromId: shooterId,
          toPoint: { ...hoop },
          startMs: getNextExercisePathStartMs(current.paths, current.markers, pace),
        },
      ],
    }));
    setPathError("");
    setSelectedId(null);
    setSelectedPathId(pathId);
    setTool("select");
  };

  const pitchPointer = (phase: "down" | "move" | "up", x: number, z: number) => {
    if (
      phase === "down" &&
      (tool === "player-blue" ||
        tool === "player-red" ||
        tool === "ball" ||
        tool === "cone" ||
        tool === "tall-cone" ||
        tool === "bench" ||
        tool === "ladder" ||
        tool === "dummy" ||
        tool.startsWith("goal-"))
    )
      return addMarker(tool, x, z);
    if (phase === "down" && tool === "shot" && shootsAtHoops) {
      setPathError(SHOOT_AT_HOOP_HINT);
      return;
    }
    if (
      phase === "down" &&
      (tool === "pass" || tool === "run" || tool === "dribble" || tool === "shot") &&
      selectedId
    ) {
      const pathId = createId("path");
      updateDraft((current) => ({
        ...current,
        paths: [
          ...normalizeExerciseTimeline(current.paths, current.markers, pace),
          {
            id: pathId,
            kind: tool,
            fromId: selectedId,
            toPoint: { x, z },
            startMs: getNextExercisePathStartMs(current.paths, current.markers, pace),
          },
        ],
      }));
      setPathError("");
      setSelectedId(null);
      setSelectedPathId(pathId);
      setTool("select");
      return;
    }
    if (phase === "down" && tool === "pass") {
      setPathError("Valitse ensin syötön lähtöpisteeksi pelaaja tai pallo");
      return;
    }
    if (phase === "down" && tool === "text") {
      const id = createId("annotation");
      updateDraft((current) => ({
        ...current,
        annotations: [...current.annotations, { id, kind: "text", text: "", color: ink, points: [{ x, z }] }],
      }));
      clearSelection();
      setSelectedAnnotationId(id);
      setEditingTextId(id);
      setTool("select");
      return;
    }
    if (!DRAW_TOOLS.includes(tool)) return;
    if (phase === "down") {
      const id = createId("annotation");
      const item: ExerciseAnnotation = {
        id,
        kind: tool as ExerciseAnnotation["kind"],
        color: ink,
        width: inkWidth,
        points: [
          { x, z },
          { x, z },
        ],
      };
      historyOpen.current = false;
      drawingGesture.current = true;
      drawingId.current = id;
      updateDraft((current) => ({ ...current, annotations: [...current.annotations, item] }));
    } else if ((phase === "move" || phase === "up") && drawingId.current) {
      const activeDrawingId = drawingId.current;
      updateDraft((current) => ({
        ...current,
        annotations: current.annotations.map((annotation) =>
          annotation.id !== activeDrawingId
            ? annotation
            : {
                ...annotation,
                points:
                  annotation.kind === "draw" ? [...annotation.points, { x, z }] : [annotation.points[0], { x, z }],
              },
        ),
      }));
    }
    if (phase === "up") {
      drawingId.current = null;
      drawingGesture.current = false;
      historyOpen.current = false;
    }
  };

  const finishTextEdit = (id: string) => {
    const annotation = draft.annotations.find((item) => item.id === id);
    if (!annotation?.text?.trim()) {
      updateDraft((current) => ({ ...current, annotations: current.annotations.filter((item) => item.id !== id) }));
      setSelectedAnnotationId(null);
    }
    setEditingTextId(null);
  };

  const selectLayer = (kind: ExerciseLayerKind, id: string) => {
    clearSelection();
    setTool("select");
    setOpenMenu(null);
    setPathError("");
    if (kind === "marker") setSelectedId(id);
    else if (kind === "path") setSelectedPathId(id);
    else selectAnnotation(id);
  };

  const removeLayer = (kind: ExerciseLayerKind, id: string) => {
    historyOpen.current = false;
    updateDraft((current) => removeExerciseLayer(current, kind, id));
    clearSelection();
    setPlaying(false);
    setPlaybackElapsedMs(0);
  };

  const removeSelected = useCallback(() => {
    if (selectedPathId) {
      updateDraft((current) => ({ ...current, paths: current.paths.filter((path) => path.id !== selectedPathId) }));
      clearSelection();
      return;
    }
    if (!selectedIds.length && !selectedAnnotationIds.length) return;
    const ids = new Set(selectedIds),
      annotationIds = new Set(selectedAnnotationIds);
    historyOpen.current = false;
    updateDraft((current) => ({
      ...current,
      markers: current.markers.filter((marker) => !ids.has(marker.id)),
      paths: current.paths.filter((path) => !ids.has(path.fromId) && (!path.toId || !ids.has(path.toId))),
      annotations: current.annotations.filter((item) => !annotationIds.has(item.id)),
    }));
    clearSelection();
  }, [clearSelection, selectedAnnotationIds, selectedIds, selectedPathId, updateDraft]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete") return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      removeSelected();
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [removeSelected]);

  const updatePath = (patch: Partial<ExercisePath>) => {
    if (!selectedPath) return;
    updateDraft((current) => {
      const paths = current.paths.map((path) => (path.id === selectedPath.id ? { ...path, ...patch } : path));
      const updated = paths.find((path) => path.id === selectedPath.id);
      return {
        ...current,
        paths:
          updated && isExerciseBallPath(updated.kind)
            ? setExercisePathStartMs(paths, updated.id, updated.startMs ?? 0, current.markers, pace)
            : paths,
      };
    });
  };

  const routeFrom = selectedPath ? draft.markers.find((marker) => marker.id === selectedPath.fromId) : null;
  const routeTo = selectedPath?.toId ? draft.markers.find((marker) => marker.id === selectedPath.toId) : null;
  const routeTarget = routeTo || selectedPath?.toPoint;
  const playbackPositionMs = Math.min(timeline.totalMs, playbackElapsedMs);
  const timelineTicks = Array.from({ length: Math.floor(timelineWindowMs / 1000) + 1 }, (_, index) => index * 1000);
  const markerName = (id?: string) => draft.markers.find((marker) => marker.id === id)?.name || "Vapaa kohta";
  const routeTargetName = (path: ExercisePath) =>
    path.kind === "shot" && shootsAtHoops && !path.toId ? "Kori" : markerName(path.toId);
  const togglePlayback = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const startMs = playbackElapsedMs >= timeline.totalMs ? 0 : playbackElapsedMs;
    setPlaybackElapsedMs(startMs);
    setPlaybackStartedAt(performance.now() - startMs / playbackSpeed);
    setPlaying(true);
  };
  const undoKeys = (
    <>
      <kbd>Ctrl</kbd>
      <span className="exercise-key-or">/</span>
      <kbd>⌘ Cmd</kbd>
      <span>+</span>
      <kbd>Z</kbd>
    </>
  );
  const toolHint =
    tool === "pass"
      ? selectedId
        ? "Valitse pelaaja, pallo tai vapaa kenttäkohta"
        : "Valitse ensin lähtöpiste"
      : tool === "run"
        ? selectedId
          ? "Valitse pelaaja, pallo tai vapaa kenttäkohta"
          : "Valitse ensin lähtöpiste"
        : tool === "dribble"
          ? selectedId
            ? "Valitse kuljetuksen kohde tai vapaa kenttäkohta"
            : "Valitse ensin pallollinen pelaaja"
          : tool === "shot"
            ? shootsAtHoops
              ? selectedId
                ? SHOOT_AT_HOOP_HINT
                : "Valitse ensin heittäjä"
              : selectedId
                ? "Valitse maali tai vapaa kenttäkohta"
                : "Valitse ensin laukoja"
            : tool === "player-blue" || tool === "player-red"
              ? "Napsauta kenttää lisätäksesi pelaajan"
              : tool === "ball"
                ? "Napsauta kenttää lisätäksesi pallon"
                : tool === "cone"
                  ? "Napsauta kenttää lisätäksesi tötsän"
                  : tool === "tall-cone"
                    ? "Napsauta kenttää lisätäksesi kartion"
                    : tool === "bench"
                      ? "Napsauta kenttää lisätäksesi penkin"
                      : tool === "ladder"
                        ? "Napsauta kenttää lisätäksesi tikkaat"
                        : tool === "dummy"
                          ? "Napsauta kenttää lisätäksesi harjoitusnuken"
                          : tool.startsWith("goal-")
                            ? "Napsauta kenttää lisätäksesi maalin"
                            : tool === "text"
                              ? "Napsauta kenttää ja kirjoita"
                              : DRAW_TOOLS.includes(tool)
                                ? "Piirrä kentälle raahaamalla"
                                : null;
  const hint =
    pathError ||
    toolHint ||
    (view === "3d" ? (
      <>
        <span>Raahaa pelaajia</span>
        <span className="exercise-hint-divider">·</span>
        <kbd className="exercise-shift-key">
          <span aria-hidden="true">⇧</span>
          <span>Shift</span>
        </kbd>
        <span>+ raahaus siirtää kenttää</span>
        <span className="exercise-hint-divider">·</span>
        <span>rulla zoomaa</span>
        <span className="exercise-hint-divider">·</span>
        {undoKeys}
        <span>kumoaa viimeisimmän toiminnon</span>
      </>
    ) : (
      <>
        <span>Raahaa pelaajia</span>
        <span className="exercise-hint-divider">·</span>
        <kbd className="exercise-shift-key">
          <span aria-hidden="true">⇧</span>
          <span>Shift</span>
        </kbd>
        <span>+ raahaus siirtää kenttää</span>
        <span className="exercise-hint-divider">·</span>
        <span>rulla zoomaa</span>
        <span className="exercise-hint-divider">·</span>
        {undoKeys}
        <span>kumoaa viimeisimmän toiminnon</span>
      </>
    ));

  const inspectorOpen =
    !openMenu &&
    (selectedElementCount > 1 ||
      selected ||
      selectedPath ||
      (selectedAnnotation && selectedAnnotation.kind !== "text"));

  const openInViewer = (nextDraft: ExerciseDraft) => {
    setDraft(nextDraft);
    setView("2d");
    setNotesOpen(false);
    setPlaying(false);
    setPlaybackElapsedMs(0);
    setViewing(true);
  };

  const libraryItems = [
    ...(isSavedVersion
      ? []
      : [{ id: "draft", name: draft.name || "Nimetön harjoite", meta: "Luonnos, ei tallennettu", draft }]),
    ...savedExercises.map((item) => ({
      id: item.id,
      name: item.name,
      meta: `Muokattu ${new Date(item.updatedAt).toLocaleDateString("fi-FI")}`,
      draft: item.draft,
    })),
  ];

  return {
    team,
    theme,
    shared,
    onBack,
    onToggleTheme,
    draft,
    setDraft,
    viewOnly,
    viewing,
    setViewing,
    wasViewOnly,
    view,
    setView,
    tool,
    setTool,
    openMenu,
    setOpenMenu,
    selectedIds,
    setSelectedIds,
    selectedId,
    setSelectedId,
    selectedAnnotationIds,
    setSelectedAnnotationIds,
    selectedAnnotationId,
    setSelectedAnnotationId,
    selectedElementCount,
    selectedPathId,
    setSelectedPathId,
    editingTextId,
    setEditingTextId,
    notesOpen,
    setNotesOpen,
    routesOpen,
    setRoutesOpen,
    hideNames,
    setHideNames,
    playing,
    setPlaying,
    playbackStartedAt,
    setPlaybackStartedAt,
    playbackElapsedMs,
    setPlaybackElapsedMs,
    playbackSpeed,
    setPlaybackSpeed,
    shareLabel,
    setShareLabel,
    imageExportLabel,
    setImageExportLabel,
    shareMenuOpen,
    setShareMenuOpen,
    sportMenuOpen,
    setSportMenuOpen,
    sportMenuRef,
    shareWithoutNames,
    setShareWithoutNames,
    exportHideNames,
    setExportHideNames,
    drawingId,
    drawingGesture,
    canUndo,
    setCanUndo,
    ink,
    setInk,
    inkWidth,
    setInkWidth,
    playerTeam,
    setPlayerTeam,
    playerColor,
    setPlayerColor,
    pathError,
    setPathError,
    toolSide,
    setToolSide,
    history,
    draftRef,
    copiedMarker,
    pasteCount,
    historyOpen,
    historyGesture,
    historyTimer,
    timelineTrackRef,
    timelineDrag,
    setTimelineDrag,
    timelineDropLane,
    setTimelineDropLane,
    timelineDragLane,
    timelineDragSideways,
    timelineGrabbedAt,
    lastPointerUpAt,
    timelineTrim,
    setTimelineTrim,
    scrubbing,
    setScrubbing,
    clearRoutesOpen,
    setClearRoutesOpen,
    layersOpen,
    setLayersOpen,
    libraryOpen,
    setLibraryOpen,
    savedExercises,
    setSavedExercises,
    savedExerciseId,
    setSavedExerciseId,
    isSavedVersion,
    selected,
    selectedAnnotation,
    selectedPath,
    pace,
    shootsAtHoops,
    court,
    shotAtHoop,
    routeLabel,
    routeLabels,
    teamLimit,
    timeline,
    timelineWindowMs,
    timelineByPath,
    passFinish,
    finishPass,
    timelineLanes,
    shownTimelineLanes,
    updateDraft,
    clearSelection,
    undo,
    seekTimeline,
    shareExercise,
    exportExerciseImage,
    saveExercise,
    openSavedExercise,
    useSavedAsTemplate,
    removeSavedExercise,
    armTool,
    toggleMenu,
    setPlayerTeamAndArm,
    addMarker,
    selectMarker,
    selectMarkerBox,
    selectPath,
    selectAnnotation,
    shootAtHoop,
    pitchPointer,
    finishTextEdit,
    selectLayer,
    removeLayer,
    removeSelected,
    updatePath,
    routeFrom,
    routeTo,
    routeTarget,
    playbackPositionMs,
    timelineTicks,
    markerName,
    routeTargetName,
    togglePlayback,
    undoKeys,
    toolHint,
    hint,
    inspectorOpen,
    openInViewer,
    libraryItems,
  };
}

export type Planner = ReturnType<typeof usePlanner>;
