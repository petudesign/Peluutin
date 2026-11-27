import { Crosshair, Footprints, Route, Spline, X } from "lucide-react";
import type { Planner } from "./usePlanner";

export function RoutePopover({
  setOpenMenu,
  selected,
  court,
  armTool,
}: Pick<Planner, "setOpenMenu" | "selected" | "court" | "armTool">) {
  return (
    <>
      <aside className="exercise-tool-popover" aria-label="Reitin asetukset">
        <div className="exercise-popover-title">
          <span>Lisää reitti</span>
          <button onClick={() => setOpenMenu(null)} aria-label="Sulje">
            <X size={16} />
          </button>
        </div>
        {selected && (selected.kind === "player" || selected.kind === "ball") ? (
          <>
            <p className="exercise-popover-copy">
              Lähtöpiste: <strong>{selected.name}</strong>
            </p>
            <div className="exercise-option-column">
              <button onClick={() => armTool("pass")}>
                <Route size={17} />
                Syöttö
              </button>
              <button onClick={() => armTool("run")}>
                <Footprints size={17} />
                Juoksu
              </button>
              <button onClick={() => armTool("dribble")}>
                <Spline size={17} />
                Kuljetus
              </button>
              <button onClick={() => armTool("shot")}>
                <Crosshair size={17} />
                {court.shotLabel}
              </button>
            </div>
          </>
        ) : (
          <p className="exercise-popover-copy">Valitse ensin kentältä pelaaja tai pallo, josta reitti alkaa.</p>
        )}
      </aside>
    </>
  );
}
