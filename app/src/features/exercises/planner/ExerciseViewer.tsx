import { ArrowLeft, Eye, EyeOff, Moon, Pause, Play, StickyNote, Sun } from "lucide-react";
import { ExerciseCanvas } from "../ExerciseCanvas";
import type { Planner } from "./usePlanner";

export function ExerciseViewer({
  theme,
  onToggleTheme,
  draft,
  view,
  setView,
  notesOpen,
  setNotesOpen,
  hideNames,
  setHideNames,
  playing,
  setPlaying,
  playbackElapsedMs,
  playbackSpeed,
  setPlaybackSpeed,
  exportHideNames,
  playbackPositionMs,
  togglePlayback,
  subtitle,
  onExit,
}: Pick<
  Planner,
  | "theme"
  | "onToggleTheme"
  | "draft"
  | "view"
  | "setView"
  | "notesOpen"
  | "setNotesOpen"
  | "hideNames"
  | "setHideNames"
  | "playing"
  | "setPlaying"
  | "playbackElapsedMs"
  | "playbackSpeed"
  | "setPlaybackSpeed"
  | "exportHideNames"
  | "playbackPositionMs"
  | "togglePlayback"
> & { subtitle: string; onExit: () => void }) {
  return (
    <>
      <main className="exercise-shell">
        <section
          className={`exercise-desktop-app exercise-shared exercise-shared-${view} ${playing ? "exercise-playing" : ""}`}
        >
          <header className="exercise-header">
            <div className="exercise-header-inner">
              <button
                className="exercise-icon-button exercise-back-left"
                onClick={onExit}
                title="Takaisin"
                aria-label="Takaisin"
              >
                <ArrowLeft size={18} />
              </button>
              <button className="exercise-brand" onClick={onExit}>
                <img src="/favicon.svg" alt="" />
                <span className="exercise-brand-lockup">
                  <b>Peluutin</b>
                  <small>{subtitle}</small>
                </span>
              </button>
              <span className="exercise-divider" />
              <strong className="exercise-shared-title">{draft.name}</strong>
              <div className="exercise-header-actions">
                <div className={`exercise-view-switch ${view === "3d" ? "is-3d" : ""}`}>
                  <span className="exercise-view-switch-thumb" aria-hidden="true" />
                  <button className={view === "2d" ? "active" : ""} onClick={() => setView("2d")}>
                    2D
                  </button>
                  <button className={view === "3d" ? "active" : ""} onClick={() => setView("3d")}>
                    3D
                  </button>
                </div>
                <button
                  className={`exercise-icon-button ${hideNames ? "active" : ""}`}
                  onClick={() => setHideNames((current) => !current)}
                >
                  {hideNames ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
                <button className="exercise-icon-button" onClick={onToggleTheme}>
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </button>
              </div>
            </div>
          </header>
          <section className="exercise-stage">
            <ExerciseCanvas
              court={draft.court}
              theme={theme}
              view={view}
              tool="pass"
              markers={draft.markers}
              paths={draft.paths}
              annotations={draft.annotations}
              goalSize={draft.goalSize}
              pitchPreset={draft.pitchPreset}
              pitchOrientation="portrait"
              pitchStyle={draft.pitchStyle}
              zoomScale={view === "2d" ? 1.12 : 1}
              labelScale={1.2}
              showResetAtDefault={false}
              showNames={!hideNames && !exportHideNames}
              selectedIds={[]}
              selectedAnnotationIds={[]}
              selectedAnnotationId={null}
              selectedPathId={null}
              editingTextId={null}
              playbackPositionMs={playbackPositionMs}
              showPlaybackFrame={playing || playbackElapsedMs > 0}
              onSelect={() => {}}
              onBoxSelect={() => {}}
              onSelectAnnotation={() => {}}
              onSelectPath={() => {}}
              onChangeText={() => {}}
              onFinishTextEdit={() => {}}
              onMove={() => {}}
              onPitchPointer={() => {}}
              onEraseAnnotation={() => {}}
            />
            {notesOpen && (draft.exerciseTheme || draft.notes || draft.coachingPoints || draft.keyQuestions) && (
              <div className="exercise-shared-notes">
                {draft.exerciseTheme && (
                  <>
                    <b>Teema</b>
                    <span>{draft.exerciseTheme}</span>
                  </>
                )}
                {draft.notes && (
                  <>
                    <b>Kuvaus ja säännöt</b>
                    <span>{draft.notes}</span>
                  </>
                )}
                {draft.coachingPoints && (
                  <>
                    <b>Valmennuspisteet</b>
                    <span>{draft.coachingPoints}</span>
                  </>
                )}
                {draft.keyQuestions && (
                  <>
                    <b>Avainkysymykset</b>
                    <span>{draft.keyQuestions}</span>
                  </>
                )}
              </div>
            )}
          </section>
          {(draft.exerciseTheme || draft.notes || draft.coachingPoints || draft.keyQuestions) && (
            <button
              className={`exercise-shared-notes-toggle ${notesOpen ? "active" : ""}`}
              onClick={() => setNotesOpen((current) => !current)}
              title={notesOpen ? "Piilota harjoitteen tiedot" : "Avaa harjoitteen tiedot"}
              aria-label={notesOpen ? "Piilota harjoitteen tiedot" : "Avaa harjoitteen tiedot"}
              aria-pressed={notesOpen}
            >
              <StickyNote size={17} />
            </button>
          )}
          <div className="exercise-playback-stack">
            <div className="exercise-playback">
              <button className={playing ? "active" : ""} onClick={togglePlayback}>
                {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pysäytä" : "Toista"}
              </button>
              <div
                className={`exercise-speed-switch speed-${playbackSpeed === 1 ? "1" : playbackSpeed === 1.5 ? "1-5" : "2"}`}
              >
                <span className="exercise-speed-switch-thumb" aria-hidden="true" />
                {([1, 1.5, 2] as const).map((speed) => (
                  <button
                    key={speed}
                    className={playbackSpeed === speed ? "active" : ""}
                    onClick={() => {
                      setPlaying(false);
                      setPlaybackSpeed(speed);
                    }}
                  >
                    {speed}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
