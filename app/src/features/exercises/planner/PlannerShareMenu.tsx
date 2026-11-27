import { Download, Link2, Share2 } from "lucide-react";
import type { Planner } from "./usePlanner";

export function PlannerShareMenu({
  shareLabel,
  imageExportLabel,
  shareMenuOpen,
  setShareMenuOpen,
  shareWithoutNames,
  setShareWithoutNames,
  shareExercise,
  exportExerciseImage,
}: Pick<
  Planner,
  | "shareLabel"
  | "imageExportLabel"
  | "shareMenuOpen"
  | "setShareMenuOpen"
  | "shareWithoutNames"
  | "setShareWithoutNames"
  | "shareExercise"
  | "exportExerciseImage"
>) {
  return (
    <>
      <div className="exercise-share-control">
        <button
          className="exercise-share-trigger"
          onClick={() => setShareMenuOpen((current) => !current)}
          aria-expanded={shareMenuOpen}
          aria-haspopup="menu"
        >
          <Share2 size={16} />
          Jaa
        </button>
        {shareMenuOpen && (
          <div className="exercise-share-menu" role="menu">
            <label className="exercise-share-names">
              <input
                type="checkbox"
                checked={shareWithoutNames}
                onChange={(event) => setShareWithoutNames(event.target.checked)}
              />
              Poista nimet ja numerot jaosta
            </label>
            <p className="exercise-share-note">Otsikko ja tekstikentät säilyvät.</p>
            <button role="menuitem" onClick={() => void shareExercise()}>
              <Link2 size={15} />
              {shareLabel}
            </button>
            <button
              role="menuitem"
              disabled={imageExportLabel !== "Lataa kuvana (PNG)"}
              onClick={() => void exportExerciseImage()}
            >
              <Download size={15} />
              {imageExportLabel}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
