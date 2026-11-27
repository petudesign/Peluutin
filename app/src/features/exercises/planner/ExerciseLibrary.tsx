import { ArrowLeft, ChevronRight, ClipboardList } from "lucide-react";
import type { Planner } from "./usePlanner";

export function ExerciseLibrary({
  team,
  onBack,
  openInViewer,
  libraryItems,
}: Pick<Planner, "team" | "onBack" | "openInViewer" | "libraryItems">) {
  return (
    <>
      <main className="exercise-shell exercise-library-page">
        <header className="exercise-library-page-header">
          <button className="exercise-icon-button" onClick={onBack} aria-label="Takaisin otteluihin">
            <ArrowLeft size={18} />
          </button>
          <div>
            <span className="eyebrow">HARJOITTEET</span>
            <h1>{team.name}</h1>
          </div>
        </header>
        <p className="exercise-library-page-note">
          Puhelimella voit katsoa ja toistaa harjoitteita. Harjoitteet luodaan ja niitä muokataan tabletilla tai
          tietokoneella.
        </p>
        {libraryItems.length ? (
          <ul className="exercise-library-page-list">
            {libraryItems.map((item) => {
              const players = item.draft.markers.filter((marker) => marker.kind === "player").length;
              return (
                <li key={item.id}>
                  <button onClick={() => openInViewer(item.draft)}>
                    <span className="exercise-library-page-icon" aria-hidden="true">
                      <ClipboardList size={20} />
                    </span>
                    <span className="exercise-library-page-copy">
                      <strong>{item.name}</strong>
                      <small>
                        {item.meta} · {players} {players === 1 ? "pelaaja" : "pelaajaa"} · {item.draft.paths.length}{" "}
                        {item.draft.paths.length === 1 ? "liike" : "liikettä"}
                      </small>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="exercise-library-empty">Tallennettuja harjoitteita ei vielä ole.</p>
        )}
      </main>
    </>
  );
}
