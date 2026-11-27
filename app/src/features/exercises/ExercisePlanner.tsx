import { Copy, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ExerciseCanvas } from "./ExerciseCanvas";
import { getExercisePitchDimensions } from "./exerciseCourts";
import { ExerciseLayersPanel } from "./ExerciseLayersPanel";
import { moveExerciseMarkerSelection } from "./exerciseTypes";
import { ExercisePlannerProps, loadDraft } from "./planner/shared";
import { PlannerHeader } from "./planner/PlannerHeader";
import { PlannerShareMenu } from "./planner/PlannerShareMenu";
import { PlannerToolbar } from "./planner/PlannerToolbar";
import { PlayerPopover } from "./planner/PlayerPopover";
import { ElementPopover } from "./planner/ElementPopover";
import { PitchPopover } from "./planner/PitchPopover";
import { RoutePopover } from "./planner/RoutePopover";
import { DrawPopover } from "./planner/DrawPopover";
import { NotesPanel } from "./planner/NotesPanel";
import { PlannerInspector } from "./planner/PlannerInspector";
import { PlaybackControls } from "./planner/PlaybackControls";
import { TimelineEditor } from "./planner/TimelineEditor";
import { ExerciseViewer } from "./planner/ExerciseViewer";
import { ExerciseLibrary } from "./planner/ExerciseLibrary";
import { usePlanner } from "./planner/usePlanner";

export function ExercisePlanner(props: ExercisePlannerProps) {
  const planner = usePlanner(props);
  const {
    team,
    theme,
    shared,
    onBack,
    draft,
    setDraft,
    viewOnly,
    viewing,
    setViewing,
    view,
    tool,
    openMenu,
    selectedIds,
    selectedAnnotationIds,
    selectedAnnotationId,
    selectedPathId,
    setSelectedPathId,
    editingTextId,
    notesOpen,
    routesOpen,
    setRoutesOpen,
    hideNames,
    playing,
    setPlaying,
    playbackElapsedMs,
    setPlaybackElapsedMs,
    exportHideNames,
    toolSide,
    scrubbing,
    clearRoutesOpen,
    setClearRoutesOpen,
    layersOpen,
    setLayersOpen,
    libraryOpen,
    setLibraryOpen,
    savedExercises,
    updateDraft,
    openSavedExercise,
    useSavedAsTemplate,
    removeSavedExercise,
    selectMarker,
    selectMarkerBox,
    selectPath,
    selectAnnotation,
    shootAtHoop,
    pitchPointer,
    finishTextEdit,
    selectLayer,
    removeLayer,
    playbackPositionMs,
    hint,
    inspectorOpen,
  } = planner;

  if (shared) return <ExerciseViewer {...planner} subtitle="Jaettu harjoite" onExit={onBack} />;
  if (viewOnly)
    return viewing ? (
      <ExerciseViewer
        {...planner}
        subtitle="Harjoite"
        onExit={() => {
          setPlaying(false);
          setViewing(false);
          setDraft(loadDraft(team));
        }}
      />
    ) : (
      <ExerciseLibrary {...planner} />
    );

  return (
    <main className="exercise-shell">
      <section className={`exercise-desktop-app exercise-tools-${toolSide}`}>
        <PlannerHeader {...planner} />

        <section className={`exercise-stage ${routesOpen ? "timeline-open" : ""}`}>
          <ExerciseCanvas
            court={draft.court}
            theme={theme}
            view={view}
            tool={tool}
            markers={draft.markers}
            paths={draft.paths}
            annotations={draft.annotations}
            goalSize={draft.goalSize}
            pitchPreset={draft.pitchPreset}
            pitchOrientation={draft.pitchOrientation}
            pitchStyle={draft.pitchStyle}
            showNames={!hideNames && !exportHideNames}
            selectedIds={selectedIds}
            selectedAnnotationIds={selectedAnnotationIds}
            selectedAnnotationId={selectedAnnotationId}
            selectedPathId={selectedPathId}
            editingTextId={editingTextId}
            playbackPositionMs={playbackPositionMs}
            showPlaybackFrame={playing || scrubbing || playbackElapsedMs > 0}
            onSelect={selectMarker}
            onBoxSelect={selectMarkerBox}
            onSelectAnnotation={selectAnnotation}
            onSelectPath={selectPath}
            onChangeText={(id, text) =>
              updateDraft((current) => ({
                ...current,
                annotations: current.annotations.map((annotation) =>
                  annotation.id === id ? { ...annotation, text } : annotation,
                ),
              }))
            }
            onFinishTextEdit={finishTextEdit}
            onMove={(id, x, z) =>
              updateDraft((current) => ({
                ...current,
                markers: moveExerciseMarkerSelection(
                  current.markers,
                  selectedIds.includes(id) ? selectedIds : [id],
                  id,
                  x,
                  z,
                  getExercisePitchDimensions(current.court, current.pitchPreset),
                ),
              }))
            }
            onPitchPointer={pitchPointer}
            onHoopPointer={shootAtHoop}
            onEraseAnnotation={(id) =>
              updateDraft((current) => ({
                ...current,
                annotations: current.annotations.filter((annotation) => annotation.id !== id),
              }))
            }
          />
          <div className="exercise-stage-hint">{hint}</div>
        </section>

        <PlannerShareMenu {...planner} />
        {libraryOpen && (
          <div
            className="exercise-library-backdrop"
            role="presentation"
            onMouseDown={(event) => event.target === event.currentTarget && setLibraryOpen(false)}
          >
            <section
              className="exercise-library-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="exercise-library-title"
            >
              <header>
                <div>
                  <span className="eyebrow">HARJOITTEET</span>
                  <h2 id="exercise-library-title">Tallennetut harjoitteet</h2>
                </div>
                <button className="exercise-icon-button" onClick={() => setLibraryOpen(false)} aria-label="Sulje">
                  <X size={18} />
                </button>
              </header>
              {savedExercises.length ? (
                <div className="exercise-library-list">
                  {savedExercises.map((item) => (
                    <article key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <small>Muokattu {new Date(item.updatedAt).toLocaleDateString("fi-FI")}</small>
                      </div>
                      <div className="exercise-library-actions">
                        <button className="button-primary" onClick={() => openSavedExercise(item)}>
                          Avaa
                        </button>
                        <button className="button-secondary" onClick={() => useSavedAsTemplate(item)}>
                          <Copy size={14} />
                          Käytä mallina
                        </button>
                        <button
                          className="exercise-library-delete"
                          onClick={() => removeSavedExercise(item)}
                          aria-label={`Poista harjoite ${item.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="exercise-library-empty">
                  Et ole vielä tallentanut harjoitteita. Tallenna nykyinen harjoite, niin voit käyttää sitä myöhemmin
                  mallina.
                </p>
              )}
            </section>
          </div>
        )}
        <PlannerToolbar {...planner} />

        {layersOpen && (
          <ExerciseLayersPanel
            draft={draft}
            selectedMarkerIds={selectedIds}
            selectedPathId={selectedPathId}
            selectedAnnotationIds={selectedAnnotationIds}
            onSelect={selectLayer}
            onRemove={removeLayer}
            onClose={() => setLayersOpen(false)}
          />
        )}

        {openMenu === "player" && <PlayerPopover {...planner} />}
        {openMenu === "element" && <ElementPopover {...planner} />}

        {openMenu === "pitch" && <PitchPopover {...planner} />}

        {openMenu === "route" && <RoutePopover {...planner} />}

        {openMenu === "shape" && <DrawPopover {...planner} />}

        {notesOpen && <NotesPanel {...planner} />}

        {inspectorOpen && <PlannerInspector {...planner} />}

        <div className={`exercise-playback-stack ${routesOpen ? "timeline-open" : ""}`}>
          <PlaybackControls {...planner} />
          <TimelineEditor {...planner} />
        </div>
        {clearRoutesOpen && (
          <ConfirmDialog
            title="Tyhjennetäänkö reitit?"
            description={`Harjoitteesta poistetaan ${draft.paths.length === 1 ? "1 reitti" : `${draft.paths.length} reittiä`}. Tätä ei voi perua.`}
            confirmLabel="Tyhjennä reitit"
            cancelLabel="Peruuta"
            onCancel={() => setClearRoutesOpen(false)}
            onConfirm={() => {
              updateDraft((current) => ({ ...current, paths: [] }));
              setSelectedPathId(null);
              setRoutesOpen(false);
              setPlaying(false);
              setPlaybackElapsedMs(0);
              setClearRoutesOpen(false);
            }}
          />
        )}
      </section>
    </main>
  );
}
