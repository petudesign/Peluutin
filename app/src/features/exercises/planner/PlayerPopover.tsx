import { X } from "lucide-react";
import { DRAW_COLORS } from "./shared";
import type { Planner } from "./usePlanner";

export function PlayerPopover({
  setTool,
  setOpenMenu,
  playerTeam,
  playerColor,
  setPlayerColor,
  court,
  teamLimit,
  setPlayerTeamAndArm,
}: Pick<
  Planner,
  | "setTool"
  | "setOpenMenu"
  | "playerTeam"
  | "playerColor"
  | "setPlayerColor"
  | "court"
  | "teamLimit"
  | "setPlayerTeamAndArm"
>) {
  return (
    <>
      <aside className="exercise-tool-popover" aria-label="Pelaajan asetukset">
        <div className="exercise-popover-title">
          <span>Lisää pelaaja</span>
          <button
            onClick={() => {
              setOpenMenu(null);
              setTool("select");
            }}
            aria-label="Sulje"
          >
            <X size={16} />
          </button>
        </div>
        <fieldset>
          <legend>Rooli harjoitteessa</legend>
          <div className="exercise-option-row">
            <button className={playerTeam === "blue" ? "active" : ""} onClick={() => setPlayerTeamAndArm("blue")}>
              <span className="exercise-team-dot own" />
              Oma joukkue
            </button>
            <button className={playerTeam === "red" ? "active" : ""} onClick={() => setPlayerTeamAndArm("red")}>
              <span className="exercise-team-dot opponent" />
              Vastustaja
            </button>
          </div>
        </fieldset>
        <fieldset>
          <legend>Väri</legend>
          <div className="exercise-color-row">
            {DRAW_COLORS.map((color) => (
              <button
                key={color}
                className={`${playerColor === color ? "active" : ""} ${color === "#ffffff" ? "light-swatch" : ""}`}
                style={{ backgroundColor: color }}
                onClick={() => setPlayerColor(color)}
                aria-label={`Valitse pelaajan väri ${color}`}
              />
            ))}
          </div>
        </fieldset>
        <p className="exercise-popover-copy exercise-player-add-hint">
          {teamLimit ? `${court.maxPlayersPerTeam} pelaajan raja täynnä` : "Napsauta kenttää lisätäksesi pelaajan"}
        </p>
      </aside>
    </>
  );
}
