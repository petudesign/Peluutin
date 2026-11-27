import { X } from "lucide-react";
import { type ExerciseTool } from "../exerciseTypes";
import { EQUIPMENT_ITEMS, GOAL_SIZE_ITEMS } from "./shared";
import type { Planner } from "./usePlanner";

export function ElementPopover({ setOpenMenu, court, armTool }: Pick<Planner, "setOpenMenu" | "court" | "armTool">) {
  return (
    <>
      <aside className="exercise-tool-popover" aria-label="Lisää elementtejä">
        <div className="exercise-popover-title">
          <span>Lisää elementtejä</span>
          <button onClick={() => setOpenMenu(null)} aria-label="Sulje">
            <X size={16} />
          </button>
        </div>
        <div className="exercise-element-grid">
          {EQUIPMENT_ITEMS.filter((item) => court.equipment.includes(item.tool)).map(
            ({ tool: itemTool, label, detail, icon: Icon }) => (
              <button key={itemTool} onClick={() => armTool(itemTool)}>
                <Icon size={18} />
                <span>
                  <b>{label}</b>
                  <small>{detail}</small>
                </span>
              </button>
            ),
          )}
        </div>
        {court.portableGoals && (
          <fieldset>
            <legend>Lisää maali</legend>
            <div className="exercise-goal-size-options">
              {GOAL_SIZE_ITEMS.map(({ value, label, icon: Icon }) => (
                <button key={value} onClick={() => armTool(`goal-${value}` as ExerciseTool)}>
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </aside>
    </>
  );
}
