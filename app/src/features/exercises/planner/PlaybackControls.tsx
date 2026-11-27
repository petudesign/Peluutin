import { Pause, Play, Redo2, Undo2 } from "lucide-react";
import { EXERCISE_NATURAL_SPEEDS, formatRouteCount } from "../exerciseTypes";
import type { Planner } from "./usePlanner";

export function PlaybackControls({
  draft,
  routesOpen,
  setRoutesOpen,
  playing,
  setPlaying,
  playbackSpeed,
  setPlaybackSpeed,
  canUndo,
  setClearRoutesOpen,
  undo,
  togglePlayback,
}: Pick<
  Planner,
  | "draft"
  | "routesOpen"
  | "setRoutesOpen"
  | "playing"
  | "setPlaying"
  | "playbackSpeed"
  | "setPlaybackSpeed"
  | "canUndo"
  | "setClearRoutesOpen"
  | "undo"
  | "togglePlayback"
>) {
  return (
    <>
      <div className="exercise-playback">
        <button className={playing ? "active" : ""} onClick={togglePlayback}>
          {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pysäytä" : "Toista"}
        </button>
        <button
          className="exercise-route-count"
          onClick={() => setRoutesOpen((current) => !current)}
          disabled={!draft.paths.length}
          aria-expanded={routesOpen}
          aria-label={`Aikajana, ${formatRouteCount(draft.paths.length)}`}
        >
          Aikajana
        </button>
        <div
          className={`exercise-speed-switch speed-${playbackSpeed === 1 ? "1" : playbackSpeed === 1.5 ? "1-5" : "2"}`}
          aria-label="Toistonopeus"
        >
          <span className="exercise-speed-switch-thumb" aria-hidden="true" />
          {([1, 1.5, 2] as const).map((speed) => (
            <button
              key={speed}
              className={playbackSpeed === speed ? "active" : ""}
              aria-pressed={playbackSpeed === speed}
              title={`${speed}×: juoksu ${EXERCISE_NATURAL_SPEEDS.runKmh * speed} km/h, pallo ${EXERCISE_NATURAL_SPEEDS.passKmh * speed} km/h`}
              onClick={() => {
                setPlaying(false);
                setPlaybackSpeed(speed);
              }}
            >
              {speed}×
            </button>
          ))}
        </div>
        <button
          className="exercise-undo"
          onClick={undo}
          disabled={!canUndo}
          title="Kumoa viimeisin toiminto (Ctrl / ⌘ + Z)"
        >
          <Undo2 size={16} />
          Kumoa
        </button>
        <button
          className="exercise-clear-routes"
          onClick={() => setClearRoutesOpen(true)}
          disabled={!draft.paths.length}
        >
          <Redo2 size={15} />
          Tyhjennä reitit
        </button>
      </div>
    </>
  );
}
