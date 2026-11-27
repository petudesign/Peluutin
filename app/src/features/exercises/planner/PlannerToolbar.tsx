import {
  CirclePlus,
  Eraser,
  Goal,
  Layers3,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Route,
  Shapes,
  StickyNote,
  Type,
  UserRoundPlus,
} from "lucide-react";
import { writeStorage } from "../../../data/safeStorage";
import { DRAW_TOOLS, TOOL_SIDE_KEY } from "./shared";
import type { Planner } from "./usePlanner";

export function PlannerToolbar({
  tool,
  openMenu,
  notesOpen,
  setNotesOpen,
  toolSide,
  setToolSide,
  layersOpen,
  setLayersOpen,
  clearSelection,
  armTool,
  toggleMenu,
}: Pick<
  Planner,
  | "tool"
  | "openMenu"
  | "notesOpen"
  | "setNotesOpen"
  | "toolSide"
  | "setToolSide"
  | "layersOpen"
  | "setLayersOpen"
  | "clearSelection"
  | "armTool"
  | "toggleMenu"
>) {
  return (
    <>
      <aside className="exercise-tools" aria-label="Harjoitteen työkalut">
        <button
          className={tool === "select" && !openMenu ? "active" : ""}
          onClick={() => {
            armTool("select");
            clearSelection();
          }}
          title="Valitse ja siirrä"
          aria-label="Valitse ja siirrä"
        >
          <MousePointer2 size={19} />
        </button>
        <button
          className={openMenu === "player" || tool === "player-blue" || tool === "player-red" ? "active" : ""}
          onClick={() => toggleMenu("player")}
          title="Lisää pelaaja"
          aria-label="Lisää pelaaja"
        >
          <UserRoundPlus size={19} />
        </button>
        <button
          className={
            openMenu === "element" ||
            ["ball", "cone", "tall-cone", "bench", "ladder", "dummy"].includes(tool) ||
            tool.startsWith("goal-")
              ? "active"
              : ""
          }
          onClick={() => toggleMenu("element")}
          title="Lisää elementtejä"
          aria-label="Lisää elementtejä"
        >
          <CirclePlus size={19} />
        </button>
        <button
          className={openMenu === "pitch" || tool.startsWith("goal-") ? "active" : ""}
          onClick={() => toggleMenu("pitch")}
          title="Kenttä ja maalit"
          aria-label="Kenttä ja maalit"
        >
          <Goal size={19} />
        </button>
        <button
          className={`${openMenu === "route" || tool === "pass" || tool === "run" || tool === "dribble" || tool === "shot" ? "active" : ""} tool-break`}
          onClick={() => toggleMenu("route")}
          title="Lisää reitti"
          aria-label="Lisää reitti"
        >
          <Route size={19} />
        </button>
        <button
          className={openMenu === "shape" || DRAW_TOOLS.includes(tool) ? "active" : ""}
          onClick={() => toggleMenu("shape")}
          title="Piirrä ja lisää kuvioita"
          aria-label="Piirrä ja lisää kuvioita"
        >
          <Shapes size={19} />
        </button>
        <button
          className={tool === "text" ? "active" : ""}
          onClick={() => armTool("text")}
          title="Lisää teksti"
          aria-label="Lisää teksti"
        >
          <Type size={19} />
        </button>
        <button
          className={layersOpen ? "active" : ""}
          onClick={() => {
            setLayersOpen((current) => !current);
            setNotesOpen(false);
          }}
          title="Tasot"
          aria-label="Tasot"
          aria-expanded={layersOpen}
          aria-controls="exercise-layers-panel"
        >
          <Layers3 size={19} />
        </button>
        <button
          className={notesOpen ? "active" : ""}
          onClick={() => {
            setNotesOpen((current) => !current);
            setLayersOpen(false);
          }}
          title="Harjoitteen tiedot"
          aria-label="Harjoitteen tiedot"
        >
          <StickyNote size={19} />
        </button>
        <button
          className={`${tool === "erase" ? "active" : ""} tool-break`}
          onClick={() => armTool("erase")}
          title="Pyyhi"
          aria-label="Pyyhi"
        >
          <Eraser size={19} />
        </button>
        <button
          className="tool-break"
          onClick={() =>
            setToolSide((current) => {
              const next = current === "right" ? "left" : "right";
              writeStorage(TOOL_SIDE_KEY, next);
              return next;
            })
          }
          title={`Siirrä työkalut ${toolSide === "right" ? "vasemmalle" : "oikealle"}`}
          aria-label={`Siirrä työkalut ${toolSide === "right" ? "vasemmalle" : "oikealle"}`}
        >
          {toolSide === "right" ? <PanelLeft size={19} /> : <PanelRight size={19} />}
        </button>
      </aside>
    </>
  );
}
