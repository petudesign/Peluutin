import { X } from "lucide-react";
import type { Planner } from "./usePlanner";

export function NotesPanel({
  draft,
  setNotesOpen,
  updateDraft,
}: Pick<Planner, "draft" | "setNotesOpen" | "updateDraft">) {
  return (
    <>
      <aside className="exercise-notes-panel" aria-label="Harjoitteen tiedot">
        <div className="exercise-popover-title">
          <span>Harjoitteen tiedot</span>
          <button onClick={() => setNotesOpen(false)} aria-label="Piilota harjoitteen tiedot">
            <X size={16} />
          </button>
        </div>
        <label>
          Teema
          <input
            value={draft.exerciseTheme || ""}
            maxLength={120}
            onChange={(event) => updateDraft((current) => ({ ...current, exerciseTheme: event.target.value }))}
            placeholder="Esim. Pelaaminen ylivoimalla"
          />
        </label>
        <label>
          Kuvaus ja säännöt
          <textarea
            className="exercise-details-description"
            value={draft.notes}
            onChange={(event) => updateDraft((current) => ({ ...current, notes: event.target.value.slice(0, 2000) }))}
            placeholder="Kuvaa harjoitteen kulku ja säännöt…"
          />
        </label>
        <label>
          Valmennuspisteet
          <textarea
            value={draft.coachingPoints || ""}
            onChange={(event) =>
              updateDraft((current) => ({ ...current, coachingPoints: event.target.value.slice(0, 1500) }))
            }
            placeholder="Mihin valmentaja kiinnittää huomiota?"
          />
        </label>
        <label>
          Avainkysymykset
          <textarea
            value={draft.keyQuestions || ""}
            onChange={(event) =>
              updateDraft((current) => ({ ...current, keyQuestions: event.target.value.slice(0, 1500) }))
            }
            placeholder="Mitä kysymyksiä pelaajille esitetään?"
          />
        </label>
        <small>Tyhjät osiot jätetään pois jaettavasta kuvasta.</small>
      </aside>
    </>
  );
}
