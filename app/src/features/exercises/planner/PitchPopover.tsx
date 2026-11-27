import { X } from "lucide-react";
import { resizeExerciseDraftContent, type ExercisePitchOrientation } from "../exerciseTypes";
import { GOAL_SIZE_ITEMS } from "./shared";
import type { Planner } from "./usePlanner";

export function PitchPopover({
  draft,
  setOpenMenu,
  court,
  updateDraft,
}: Pick<Planner, "draft" | "setOpenMenu" | "court" | "updateDraft">) {
  return (
    <>
      <aside className="exercise-tool-popover" aria-label="Kentän ja maalien asetukset">
        <div className="exercise-popover-title">
          <span>Kenttä ja maalit</span>
          <button onClick={() => setOpenMenu(null)} aria-label="Sulje">
            <X size={16} />
          </button>
        </div>
        <fieldset>
          <legend>Tyyli</legend>
          <div className="exercise-option-row exercise-pitch-style-options">
            {court.styles.map(({ id: value, label }) => (
              <button
                key={value}
                className={draft.pitchStyle === value ? "active" : ""}
                aria-pressed={draft.pitchStyle === value}
                onClick={() => updateDraft((current) => ({ ...current, pitchStyle: value }))}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Kentän koko</legend>
          <div className="exercise-option-row">
            {court.presets.map(({ id: value, label }) => (
              <button
                key={value}
                className={draft.pitchPreset === value ? "active" : ""}
                onClick={() => updateDraft((current) => resizeExerciseDraftContent(current, value))}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Suunta</legend>
          <div className="exercise-option-row">
            {(
              [
                ["landscape", "Vaaka"],
                ["portrait", "Pysty"],
              ] as Array<[ExercisePitchOrientation, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                className={draft.pitchOrientation === value ? "active" : ""}
                onClick={() => updateDraft((current) => ({ ...current, pitchOrientation: value }))}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        {draft.pitchStyle !== "plain-grass" && court.endGoalSizes.length > 0 && (
          <fieldset>
            <legend>Päätymaalien koko</legend>
            <div className="exercise-goal-size-options">
              {GOAL_SIZE_ITEMS.filter(({ value }) => court.endGoalSizes.includes(value)).map(
                ({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    className={draft.goalSize === value ? "active" : ""}
                    onClick={() => updateDraft((current) => ({ ...current, goalSize: value }))}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ),
              )}
            </div>
          </fieldset>
        )}
      </aside>
    </>
  );
}
