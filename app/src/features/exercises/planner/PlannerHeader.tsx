import { ArrowLeft, BookmarkPlus, Check, ChevronDown, Eye, EyeOff, FolderOpen, Moon, Pencil, Sun } from "lucide-react";
import { EXERCISE_COURT_LIST } from "../exerciseCourts";
import { writeStorage } from "../../../data/safeStorage";
import { changeExerciseCourt } from "../exerciseTypes";
import { HIDE_NAMES_KEY } from "./shared";
import type { Planner } from "./usePlanner";

export function PlannerHeader({
  theme,
  onBack,
  onToggleTheme,
  draft,
  view,
  setView,
  hideNames,
  setHideNames,
  sportMenuOpen,
  setSportMenuOpen,
  sportMenuRef,
  setLibraryOpen,
  isSavedVersion,
  court,
  updateDraft,
  saveExercise,
}: Pick<
  Planner,
  | "theme"
  | "onBack"
  | "onToggleTheme"
  | "draft"
  | "view"
  | "setView"
  | "hideNames"
  | "setHideNames"
  | "sportMenuOpen"
  | "setSportMenuOpen"
  | "sportMenuRef"
  | "setLibraryOpen"
  | "isSavedVersion"
  | "court"
  | "updateDraft"
  | "saveExercise"
>) {
  return (
    <>
      <header className="exercise-header">
        <div className="exercise-header-inner">
          <button className="exercise-icon-button exercise-back-left" onClick={onBack} title="Takaisin otteluihin">
            <ArrowLeft size={18} />
          </button>
          <button className="exercise-brand" onClick={onBack} aria-label="Peluutin Ottelut -näkymään">
            <img src="/favicon.svg" alt="" />
            <span className="exercise-brand-lockup">
              <b>Peluutin</b>
              <small>Harjoitteet</small>
            </span>
          </button>
          <span className="exercise-divider" />
          <label className="exercise-title-editor">
            <input
              className="exercise-title-input"
              size={Math.max(12, Math.min(32, draft.name.length + 1))}
              value={draft.name}
              onChange={(event) => updateDraft((current) => ({ ...current, name: event.target.value.slice(0, 60) }))}
              aria-label="Harjoitteen nimi"
            />
            <Pencil size={14} aria-hidden="true" />
          </label>
          <div className="exercise-title-actions">
            <button
              className={`exercise-save-trigger ${isSavedVersion ? "is-saved" : ""}`}
              onClick={saveExercise}
              disabled={isSavedVersion}
            >
              <BookmarkPlus size={15} />
              {isSavedVersion ? "Tallennettu" : "Tallenna"}
            </button>
            <button
              className="exercise-icon-button"
              onClick={() => setLibraryOpen(true)}
              title="Tallennetut harjoitteet"
              aria-label="Tallennetut harjoitteet"
            >
              <FolderOpen size={18} />
            </button>
          </div>
          <div className="exercise-header-actions">
            <div className="exercise-sport-control" ref={sportMenuRef}>
              <button
                className="exercise-share-trigger exercise-sport-trigger"
                onClick={() => setSportMenuOpen((current) => !current)}
                aria-expanded={sportMenuOpen}
                aria-haspopup="menu"
                aria-label={`Laji: ${court.label}`}
              >
                {court.label}
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {sportMenuOpen && (
                <div className="exercise-share-menu exercise-sport-menu" role="menu" aria-label="Valitse laji">
                  {EXERCISE_COURT_LIST.map((item) => (
                    <button
                      key={item.id}
                      role="menuitemradio"
                      aria-checked={court.id === item.id}
                      className={court.id === item.id ? "active" : ""}
                      onClick={() => {
                        updateDraft((current) => changeExerciseCourt(current, item.id));
                        setSportMenuOpen(false);
                      }}
                    >
                      {item.label}
                      {court.id === item.id && <Check size={14} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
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
              onClick={() =>
                setHideNames((current) => {
                  const next = !current;
                  writeStorage(HIDE_NAMES_KEY, String(next));
                  return next;
                })
              }
              title={hideNames ? "Näytä nimet" : "Piilota nimet"}
              aria-label={hideNames ? "Näytä nimet" : "Piilota nimet"}
              aria-pressed={hideNames}
            >
              {hideNames ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              className="exercise-icon-button"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
              aria-label={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
