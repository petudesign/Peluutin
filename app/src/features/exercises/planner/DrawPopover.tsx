import { X } from "lucide-react";
import { DRAW_COLORS, SHAPE_ITEMS } from "./shared";
import type { Planner } from "./usePlanner";

export function DrawPopover({
  setOpenMenu,
  ink,
  setInk,
  inkWidth,
  setInkWidth,
  armTool,
}: Pick<Planner, "setOpenMenu" | "ink" | "setInk" | "inkWidth" | "setInkWidth" | "armTool">) {
  return (
    <>
      <aside className="exercise-tool-popover" aria-label="Piirrostyökalut">
        <div className="exercise-popover-title">
          <span>Piirrä ja muodot</span>
          <button onClick={() => setOpenMenu(null)} aria-label="Sulje">
            <X size={16} />
          </button>
        </div>
        <div className="exercise-shape-grid">
          {SHAPE_ITEMS.map(({ tool: item, label, icon: Icon }) => (
            <button key={item} onClick={() => armTool(item)}>
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
        <fieldset>
          <legend>Piirrosväri</legend>
          <div className="exercise-color-row">
            {DRAW_COLORS.map((color) => (
              <button
                key={color}
                className={`${ink === color ? "active" : ""} ${color === "#ffffff" ? "light-swatch" : ""}`}
                style={{ backgroundColor: color }}
                onClick={() => setInk(color)}
                aria-label={`Valitse väri ${color}`}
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
              <button key={width} className={inkWidth === width ? "active" : ""} onClick={() => setInkWidth(width)}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <small>Väri ja paksuus vaikuttavat uusiin piirroksiin ja kuvioihin.</small>
      </aside>
    </>
  );
}
