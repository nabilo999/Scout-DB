import { useState } from "react";
import ShortlistButton from "./ShortlistButton";
import DevelopmentFocus from "./DevelopmentFocus";
import PlayerCard from "./PlayerCard";
import OverviewPanel from "./OverviewPanel";
import PageControls from "./PageControls";
import Attributes from "./Attributes";
import Projections from "./Projections";

export default function PlayerReport({ player, playerId }) {
  const [overviewPage, setOverviewPage] = useState(0);
  const [detailsPage, setDetailsPage] = useState(0);
  return (
    <main className="report-screen">
      <div className="report-frame">
        <div className="report-inner">
          <section className="report-left">
            <h1>Player Report</h1>
            <PlayerCard player={player} />
            <div className="overview-content" key={overviewPage}>
              <OverviewPanel player={player} page={overviewPage} />
            </div>
            <PageControls
              pages={[
                "Attribute distribution",
                "Season snapshot",
                "Rating trend",
              ]}
              selected={overviewPage}
              onChange={setOverviewPage}
              label="overview page"
            />
          </section>
          <section className="report-right">
            <header className="details-header">
              <h2>{detailsPage === 0 ? "Attributes" : "Projections"}</h2>
              <PageControls
                pages={["Player attributes", "Projections and historical comparisons"]}
                selected={detailsPage}
                onChange={setDetailsPage}
                label="details page"
              />
            </header>
            <div className="details-content" key={detailsPage}>
              {detailsPage === 0 && (player.attributes
                ? <Attributes groups={player.attributes} />
                : <p className="panel-message">No attribute ratings available.</p>)}
              {detailsPage === 1 && <Projections player={player} />}
            </div>
          </section>
        </div>
      </div>
      <footer className="report-footer">
        <a className="action-button" href="#/search"><span aria-hidden="true">←</span> New Search</a>
        <div className="report-player-actions">
          <ShortlistButton player={{ ...player, id: playerId }} />
          <DevelopmentFocus playerId={playerId} name={player.name} season={player.season} className="action-button" />
          <a className="action-button primary-action" href={`#/scout/${encodeURIComponent(playerId)}`}>Scout <span aria-hidden="true">→</span></a>
        </div>
      </footer>
    </main>
  );
}
