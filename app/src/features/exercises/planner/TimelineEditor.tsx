import { ArrowRight, X } from "lucide-react";
import {
  EXERCISE_MAX_DURATION_MS,
  EXERCISE_MIN_DURATION_MS,
  EXERCISE_NATURAL_SPEEDS,
  getExercisePathNaturalDurationMs,
  setExercisePathDurationMs,
  type ExerciseTimelineEntry,
} from "../exerciseTypes";
import { formatTimelineDuration, formatTimelineTime } from "./shared";
import type { Planner } from "./usePlanner";

export function TimelineEditor({
  draft,
  setSelectedId,
  setSelectedAnnotationId,
  selectedPathId,
  setSelectedPathId,
  routesOpen,
  setRoutesOpen,
  setPlaying,
  setPlaybackElapsedMs,
  playbackSpeed,
  timelineTrackRef,
  setTimelineDrag,
  timelineDropLane,
  timelineGrabbedAt,
  setTimelineTrim,
  scrubbing,
  setScrubbing,
  pace,
  routeLabel,
  timeline,
  timelineWindowMs,
  timelineLanes,
  shownTimelineLanes,
  updateDraft,
  seekTimeline,
  playbackPositionMs,
  timelineTicks,
  markerName,
  routeTargetName,
}: Pick<
  Planner,
  | "draft"
  | "setSelectedId"
  | "setSelectedAnnotationId"
  | "selectedPathId"
  | "setSelectedPathId"
  | "routesOpen"
  | "setRoutesOpen"
  | "setPlaying"
  | "setPlaybackElapsedMs"
  | "playbackSpeed"
  | "timelineTrackRef"
  | "setTimelineDrag"
  | "timelineDropLane"
  | "timelineGrabbedAt"
  | "setTimelineTrim"
  | "scrubbing"
  | "setScrubbing"
  | "pace"
  | "routeLabel"
  | "timeline"
  | "timelineWindowMs"
  | "timelineLanes"
  | "shownTimelineLanes"
  | "updateDraft"
  | "seekTimeline"
  | "playbackPositionMs"
  | "timelineTicks"
  | "markerName"
  | "routeTargetName"
>) {
  const renderTimelineClip = (entry: ExerciseTimelineEntry, lane: number) => {
    const path = draft.paths.find((item) => item.id === entry.pathId);
    if (!path) return null;
    const naturalDuration = entry.naturalDurationMs ?? getExercisePathNaturalDurationMs(path, draft.markers, pace);
    const durationChanged = Number.isFinite(path.durationMs) && Math.abs(entry.durationMs - naturalDuration) >= 25;
    const changeDuration = (durationMs: number) =>
      updateDraft((current) => ({
        ...current,
        paths: setExercisePathDurationMs(current.paths, entry.pathId, durationMs, current.markers, pace),
      }));
    return (
      <div
        key={entry.pathId}
        role="button"
        tabIndex={0}
        className={`exercise-timeline-clip ${path.kind} ${entry.pathId === selectedPathId ? "active" : ""} ${durationChanged ? "trimmed" : ""}`}
        style={{
          left: `${(entry.startMs / timelineWindowMs) * 100}%`,
          width: `${(entry.durationMs / timelineWindowMs) * 100}%`,
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          setSelectedId(null);
          setSelectedAnnotationId(null);
          setSelectedPathId(entry.pathId);
          updateDraft((current) => ({
            ...current,
            paths: current.paths.map((item) => (item.id === entry.pathId ? { ...item, timelineLane: lane } : item)),
          }));
          timelineGrabbedAt.current = performance.now();
          setTimelineDrag({
            pathId: entry.pathId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            initialStartMs: entry.startMs,
            initialLane: lane,
            laneCount: shownTimelineLanes.length,
          });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setSelectedId(null);
            setSelectedAnnotationId(null);
            setSelectedPathId(entry.pathId);
          }
        }}
        title={`${routeLabel(path)}: ${markerName(path.fromId)} → ${routeTargetName(path)} · ${formatTimelineDuration(entry.durationMs)}`}
      >
        <span className="exercise-timeline-route-label">
          <b>
            {routeLabel(path)} · {markerName(path.fromId)}
          </b>
          <ArrowRight size={12} strokeWidth={2.5} aria-hidden="true" />
          <b>{routeTargetName(path)}</b>
        </span>
        <small>{formatTimelineDuration(entry.durationMs)}</small>
        <span
          className="exercise-timeline-trim-handle"
          role="slider"
          tabIndex={0}
          aria-label={`Säädä reitin ${markerName(path.fromId)}–${routeTargetName(path)} kestoa`}
          aria-valuemin={EXERCISE_MIN_DURATION_MS}
          aria-valuemax={EXERCISE_MAX_DURATION_MS}
          aria-valuenow={Math.round(entry.durationMs)}
          aria-valuetext={formatTimelineDuration(entry.durationMs)}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSelectedId(null);
            setSelectedAnnotationId(null);
            setSelectedPathId(entry.pathId);
            timelineGrabbedAt.current = performance.now();
            setTimelineTrim({ pathId: entry.pathId, pointerX: event.clientX, initialDurationMs: entry.durationMs });
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            event.stopPropagation();
            changeDuration(entry.durationMs + (event.key === "ArrowRight" ? 100 : -100));
          }}
        />
      </div>
    );
  };
  return (
    <>
      {routesOpen && (
        <aside
          className={`exercise-timeline-editor ${timelineLanes.length > 5 ? "has-overflow" : ""}`}
          aria-label="Reittien aikajana"
        >
          <header>
            <div>
              <b>Aikajana</b>
              <span>Kesto {formatTimelineTime(timeline.totalMs)}</span>
            </div>
            <small>
              {playbackSpeed.toString().replace(".", ",")}× · perusnopeus: juoksu{" "}
              {EXERCISE_NATURAL_SPEEDS.runKmh * playbackSpeed} km/h · pallo{" "}
              {EXERCISE_NATURAL_SPEEDS.passKmh * playbackSpeed} km/h
            </small>
            <button onClick={() => setRoutesOpen(false)} aria-label="Sulje aikajana">
              <X size={16} />
            </button>
          </header>
          <div className="exercise-timeline-body">
            <div className="exercise-timeline-labels">
              <span className="ruler-spacer" />
              {shownTimelineLanes.map((_, index) => (
                <span key={index}>{index < timelineLanes.length ? `Raita ${index + 1}` : "Uusi raita"}</span>
              ))}
            </div>
            <div className="exercise-timeline-track-area" ref={timelineTrackRef}>
              <div className="exercise-timeline-ruler">
                {timelineTicks.map((tick) => (
                  <span key={tick} style={{ left: `${(tick / timelineWindowMs) * 100}%` }}>
                    {tick / 1000}s
                  </span>
                ))}
              </div>
              {timelineTicks.map((tick) => (
                <i
                  className="exercise-timeline-grid-line"
                  key={tick}
                  style={{ left: `${(tick / timelineWindowMs) * 100}%` }}
                />
              ))}
              {shownTimelineLanes.map((lane, index) => (
                <div
                  className={`exercise-timeline-track ${timelineDropLane === index ? "drop-target" : ""} ${index === timelineLanes.length ? "new-lane" : ""}`}
                  key={index}
                >
                  {lane.map((entry) => renderTimelineClip(entry, index))}
                </div>
              ))}
              <div
                className={`exercise-timeline-playhead ${scrubbing ? "dragging" : ""}`}
                role="slider"
                tabIndex={0}
                aria-label="Toiston kohta"
                aria-valuemin={0}
                aria-valuemax={Math.round(timeline.totalMs)}
                aria-valuenow={Math.round(playbackPositionMs)}
                aria-valuetext={formatTimelineTime(playbackPositionMs)}
                style={{ left: `${(playbackPositionMs / timelineWindowMs) * 100}%` }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  setPlaying(false);
                  setScrubbing(true);
                  seekTimeline(event.clientX);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  setPlaying(false);
                  setPlaybackElapsedMs((current) =>
                    Math.min(timeline.totalMs, Math.max(0, current + (event.key === "ArrowRight" ? 100 : -100))),
                  );
                }}
              >
                <span>{formatTimelineTime(playbackPositionMs)}</span>
              </div>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
