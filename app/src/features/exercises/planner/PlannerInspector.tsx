import { CircleDot, Footprints, Goal, Redo2, Route, Trash2, X } from "lucide-react";
import {
  canTargetExercisePath,
  getExerciseMarkerColor,
  resetExercisePathDuration,
  type ExerciseGoalSize,
} from "../exerciseTypes";
import { DRAW_COLORS, FINISH_STYLES, formatTimelineDuration } from "./shared";
import type { Planner } from "./usePlanner";

export function PlannerInspector({
  theme,
  draft,
  selectedIds,
  selectedAnnotationIds,
  selectedElementCount,
  selected,
  selectedAnnotation,
  selectedPath,
  pace,
  court,
  shotAtHoop,
  timelineByPath,
  passFinish,
  finishPass,
  updateDraft,
  clearSelection,
  removeSelected,
  updatePath,
  routeFrom,
  routeTo,
  routeTarget,
}: Pick<
  Planner,
  | "theme"
  | "draft"
  | "selectedIds"
  | "selectedAnnotationIds"
  | "selectedElementCount"
  | "selected"
  | "selectedAnnotation"
  | "selectedPath"
  | "pace"
  | "court"
  | "shotAtHoop"
  | "timelineByPath"
  | "passFinish"
  | "finishPass"
  | "updateDraft"
  | "clearSelection"
  | "removeSelected"
  | "updatePath"
  | "routeFrom"
  | "routeTo"
  | "routeTarget"
>) {
  return (
    <>
      <aside className="exercise-inspector">
        <div className="exercise-inspector-title">
          <span>
            {selectedElementCount > 1
              ? `${selectedElementCount} valittua`
              : selectedPath
                ? "Reitti"
                : selectedAnnotation
                  ? "Kuvio"
                  : selected?.kind === "player"
                    ? "Pelaaja"
                    : "Elementti"}
          </span>
          <button onClick={clearSelection} aria-label="Sulje">
            <X size={16} />
          </button>
        </div>
        {selectedIds.length > 1 && selectedAnnotationIds.length === 0 && (
          <p className="exercise-popover-copy">Raahaa yhtä valituista elementeistä siirtääksesi koko ryhmää.</p>
        )}
        {selected && (
          <>
            <label>
              Nimi
              <input
                value={selected.name}
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    markers: current.markers.map((marker) =>
                      marker.id === selected.id ? { ...marker, name: event.target.value.slice(0, 28) } : marker,
                    ),
                  }))
                }
              />
            </label>
            {selected.kind === "player" && (
              <>
                <label>
                  Numero
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={selected.number || 0}
                    onChange={(event) =>
                      updateDraft((current) => ({
                        ...current,
                        markers: current.markers.map((marker) =>
                          marker.id === selected.id ? { ...marker, number: Number(event.target.value) } : marker,
                        ),
                      }))
                    }
                  />
                </label>
                {selected.team === "red" && (
                  <div className="exercise-opponent-label">
                    <span className="exercise-team-dot opponent" />
                    Vastustajapelaaja
                  </div>
                )}
                <fieldset>
                  <legend>Katse</legend>
                  <div className="exercise-option-row">
                    <button
                      className={selected.rotation === undefined ? "active" : ""}
                      aria-pressed={selected.rotation === undefined}
                      onClick={() =>
                        updateDraft((current) => ({
                          ...current,
                          markers: current.markers.map((marker) =>
                            marker.id === selected.id ? { ...marker, rotation: undefined } : marker,
                          ),
                        }))
                      }
                    >
                      Automaattinen
                    </button>
                    <button
                      className={selected.rotation !== undefined ? "active" : ""}
                      aria-pressed={selected.rotation !== undefined}
                      onClick={() =>
                        updateDraft((current) => ({
                          ...current,
                          markers: current.markers.map((marker) =>
                            marker.id === selected.id ? { ...marker, rotation: marker.rotation ?? 0 } : marker,
                          ),
                        }))
                      }
                    >
                      Oma suunta
                    </button>
                  </div>
                  {selected.rotation !== undefined && (
                    <div className="exercise-curve-control">
                      <input
                        type="range"
                        min="0"
                        max="345"
                        step="15"
                        aria-label="Katseen suunta"
                        value={selected.rotation}
                        onChange={(event) =>
                          updateDraft((current) => ({
                            ...current,
                            markers: current.markers.map((marker) =>
                              marker.id === selected.id ? { ...marker, rotation: Number(event.target.value) } : marker,
                            ),
                          }))
                        }
                      />
                      <output>{selected.rotation}°</output>
                    </div>
                  )}
                  <p className="exercise-popover-copy">
                    {selected.rotation === undefined
                      ? "Katsoo omaa liikettään, tulevaa syöttöä tai palloa."
                      : "Pitää suunnan, kun ei itse liiku, syötä tai heitä."}
                  </p>
                </fieldset>
                <fieldset>
                  <legend>Väri</legend>
                  <div className="exercise-color-row">
                    {DRAW_COLORS.map((color) => (
                      <button
                        key={color}
                        className={`${getExerciseMarkerColor(selected, theme) === color ? "active" : ""} ${color === "#ffffff" ? "light-swatch" : ""}`}
                        style={{ backgroundColor: color }}
                        onClick={() =>
                          updateDraft((current) => ({
                            ...current,
                            markers: current.markers.map((marker) =>
                              marker.id === selected.id ? { ...marker, color } : marker,
                            ),
                          }))
                        }
                        aria-label={`Vaihda pelaajan väri ${color}`}
                      />
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            {(selected.kind === "dummy" || selected.kind === "bench" || selected.kind === "ladder") && (
              <label>
                Suunta
                <div className="exercise-curve-control">
                  <input
                    type="range"
                    min="0"
                    max="345"
                    step="15"
                    value={selected.rotation ?? 0}
                    onChange={(event) =>
                      updateDraft((current) => ({
                        ...current,
                        markers: current.markers.map((marker) =>
                          marker.id === selected.id ? { ...marker, rotation: Number(event.target.value) } : marker,
                        ),
                      }))
                    }
                  />
                  <output>{selected.rotation ?? 0}°</output>
                </div>
              </label>
            )}
            {selected.kind === "goal" && (
              <>
                <fieldset>
                  <legend>Koko</legend>
                  <div className="exercise-goal-size-options">
                    {(
                      [
                        ["small", "Pieni"],
                        ["youth", "Juniori"],
                        ["full", "Iso"],
                      ] as Array<[ExerciseGoalSize, string]>
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        className={selected.goalSize === value ? "active" : ""}
                        onClick={() =>
                          updateDraft((current) => ({
                            ...current,
                            markers: current.markers.map((marker) =>
                              marker.id === selected.id ? { ...marker, goalSize: value } : marker,
                            ),
                          }))
                        }
                      >
                        <Goal size={15} />
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  Suunta
                  <div className="exercise-curve-control">
                    <input
                      type="range"
                      min="0"
                      max="345"
                      step="15"
                      value={selected.rotation ?? 0}
                      onChange={(event) =>
                        updateDraft((current) => ({
                          ...current,
                          markers: current.markers.map((marker) =>
                            marker.id === selected.id ? { ...marker, rotation: Number(event.target.value) } : marker,
                          ),
                        }))
                      }
                    />
                    <output>{selected.rotation ?? 0}°</output>
                  </div>
                </label>
              </>
            )}
          </>
        )}
        {selectedAnnotation && (
          <>
            <fieldset>
              <legend>Väri</legend>
              <div className="exercise-color-row">
                {DRAW_COLORS.map((color) => (
                  <button
                    key={color}
                    className={`${selectedAnnotation.color === color ? "active" : ""} ${color === "#ffffff" ? "light-swatch" : ""}`}
                    style={{ backgroundColor: color }}
                    onClick={() =>
                      updateDraft((current) => ({
                        ...current,
                        annotations: current.annotations.map((annotation) =>
                          annotation.id === selectedAnnotation.id ? { ...annotation, color } : annotation,
                        ),
                      }))
                    }
                    aria-label={`Vaihda väri ${color}`}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Paksuus</legend>
              <div className="exercise-width-options">
                {(
                  [
                    [1, "Ohut"],
                    [2, "Normaali"],
                    [3, "Paksu"],
                  ] as Array<[1 | 2 | 3, string]>
                ).map(([width, label]) => (
                  <button
                    key={width}
                    className={(selectedAnnotation.width ?? 2) === width ? "active" : ""}
                    onClick={() =>
                      updateDraft((current) => ({
                        ...current,
                        annotations: current.annotations.map((annotation) =>
                          annotation.id === selectedAnnotation.id ? { ...annotation, width } : annotation,
                        ),
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {selectedPath && routeFrom && routeTarget && (
          <>
            <div className="exercise-path-kind">
              {(
                [
                  ["pass", "Syöttö", Route],
                  ["run", "Juoksu", Footprints],
                  ["dribble", "Kuljetus", CircleDot],
                  ["shot", court.shotLabel, Goal],
                ] as const
              ).map(([kind, label, Icon]) => {
                const enabled = routeTo
                  ? canTargetExercisePath(kind, routeFrom, routeTo)
                  : routeFrom.kind === "player" || routeFrom.kind === "ball";
                return (
                  <button
                    key={kind}
                    className={selectedPath.kind === kind ? "active" : ""}
                    disabled={!enabled}
                    onClick={() => enabled && updatePath({ kind })}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                );
              })}
            </div>
            {selectedPath.kind === "shot" && shotAtHoop && court.shotStyles.length > 1 && (
              <fieldset>
                <legend>Heiton tapa</legend>
                <div className="exercise-option-row">
                  {court.shotStyles.map((style) => {
                    const active = (selectedPath.shotStyle ?? "jump") === style.id;
                    return (
                      <button
                        key={style.id}
                        className={active ? "active" : ""}
                        aria-pressed={active}
                        onClick={() => updatePath({ shotStyle: style.id === "jump" ? undefined : style.id })}
                      >
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {selectedPath.kind === "pass" && court.passStyles.length > 1 && (
              <fieldset>
                <legend>Syötön tapa</legend>
                <div className="exercise-option-row">
                  {court.passStyles.map((style) => {
                    const active = (selectedPath.passStyle ?? "direct") === style.id;
                    return (
                      <button
                        key={style.id}
                        className={active ? "active" : ""}
                        aria-pressed={active}
                        onClick={() => updatePath({ passStyle: style.id === "direct" ? undefined : style.id })}
                      >
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {passFinish && (
              <fieldset>
                <legend>Viimeistely</legend>
                <div className="exercise-option-row">
                  {FINISH_STYLES.map((style) => {
                    const active = passFinish.existing ? (passFinish.existing.shotStyle ?? "jump") === style : false;
                    return (
                      <button
                        key={style}
                        className={active ? "active" : ""}
                        aria-pressed={active}
                        onClick={() => finishPass(style)}
                      >
                        {court.shotStyles.find((item) => item.id === style)?.label ?? style}
                      </button>
                    );
                  })}
                </div>
                <p className="exercise-popover-copy">
                  {passFinish.existing
                    ? "Vastaanottaja viimeistelee heti kiinnioton jälkeen."
                    : selectedPath.passStyle === "lob"
                      ? "Lobbi ja donkki tai lay-up muodostavat alley-oopin."
                      : "Lisää vastaanottajalle viimeistely heti kiinnioton jälkeen."}
                </p>
              </fieldset>
            )}
            <label>
              Lähtö
              <select
                value={selectedPath.fromId}
                onChange={(event) => {
                  const nextFrom = draft.markers.find((marker) => marker.id === event.target.value);
                  if (
                    nextFrom &&
                    (routeTo
                      ? canTargetExercisePath(selectedPath.kind, nextFrom, routeTo)
                      : nextFrom.kind === "player" || nextFrom.kind === "ball")
                  )
                    updatePath({ fromId: event.target.value });
                }}
              >
                {draft.markers
                  .filter(
                    (marker) =>
                      (marker.kind === "player" || marker.kind === "ball") &&
                      (!routeTo || canTargetExercisePath(selectedPath.kind, marker, routeTo)),
                  )
                  .map((marker) => (
                    <option key={marker.id} value={marker.id}>
                      {marker.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Kohde
              <select
                value={selectedPath.toId || "__point__"}
                onChange={(event) => {
                  if (event.target.value === "__point__") return;
                  const nextTo = draft.markers.find((marker) => marker.id === event.target.value);
                  if (nextTo && canTargetExercisePath(selectedPath.kind, routeFrom, nextTo))
                    updatePath({ toId: event.target.value, toPoint: undefined });
                }}
              >
                {selectedPath.toPoint && <option value="__point__">{shotAtHoop ? "Kori" : "Vapaa kenttäkohta"}</option>}
                {draft.markers
                  .filter(
                    (marker) =>
                      marker.id !== selectedPath.fromId && canTargetExercisePath(selectedPath.kind, routeFrom, marker),
                  )
                  .map((marker) => (
                    <option key={marker.id} value={marker.id}>
                      {marker.name}
                    </option>
                  ))}
              </select>
            </label>
            {!shotAtHoop && (
              <label>
                Kaarevuus
                <div className="exercise-curve-control">
                  <input
                    type="range"
                    min="-1"
                    max="1"
                    step="0.05"
                    value={selectedPath.curve ?? 0}
                    onChange={(event) => updatePath({ curve: Number(event.target.value) })}
                  />
                  <output>{Math.round((selectedPath.curve ?? 0) * 100)} %</output>
                </div>
              </label>
            )}
            <div className="exercise-path-duration">
              <span>
                Kesto <b>{formatTimelineDuration(timelineByPath.get(selectedPath.id)?.durationMs ?? 0)}</b>
              </span>
              {Number.isFinite(selectedPath.durationMs) && (
                <button
                  onClick={() =>
                    updateDraft((current) => ({
                      ...current,
                      paths: resetExercisePathDuration(current.paths, selectedPath.id, current.markers, pace),
                    }))
                  }
                >
                  <Redo2 size={14} />
                  Palauta luonnollinen kesto
                </button>
              )}
            </div>
          </>
        )}
        <button className="exercise-delete-button" onClick={removeSelected}>
          <Trash2 size={15} />
          Poista
        </button>
      </aside>
    </>
  );
}
