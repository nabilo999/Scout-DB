import { useEffect, useRef, useState } from "react";
import { getClubs, getTeamFit } from "../data/scoutApi";
import { formatNumber } from "../data/scoutReport";
import Panel from "./Panel";
import PlayerCard from "./PlayerCard";

const leagueNames = {
  EPL: "Premier League", ESP: "La Liga", FRA: "Ligue 1", GER: "Bundesliga", ITA: "Serie A",
};

function FitCard({ result }) {
  const { development } = result;
  return (
    <Panel title="Team Fit">
      {result.reason ? <p>{result.reason}</p> : (
        <div className="fit-result">
          <div className="fit-summary">
            <div>
              <h3>{result.team}</h3>
              <span>{[leagueNames[result.league] || result.league, result.most_used_formation].filter(Boolean).join(" · ")}</span>
            </div>
            <div className="fit-score">{Math.round(result.fit)}<small> / 100</small></div>
          </div>
          <dl className="fit-metrics">
            {[["Playing style", result.style], ["Squad need", result.need], ["Formation", result.formation], ["Club level", result.level]].map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value == null ? "—" : Math.round(value)}</dd></div>
            ))}
          </dl>
          <p className="fit-notes">{result.why.split("; ").join(" · ")}</p>
          {development && (
            <div className="fit-development">
              <h3>Development outlook</h3>
              <dl className="fit-metrics">
                <div><dt>Projected role score</dt><dd>{formatNumber(development.projected)}</dd></div>
                <div><dt>Chance of improvement¹</dt><dd>{Math.round(development.develop)}%</dd></div>
                <div><dt>Club blueprint match</dt><dd>{development.blueprint == null ? "—" : `${Math.round(development.blueprint)} / 100`}</dd></div>
              </dl>
              {development.plays_like && <p><strong>Closest match</strong> · {development.plays_like}</p>}
              <p className="fit-notes">{development.evidence.replace(" -> ", " → ")}</p>
              <small>¹ A higher role score and at least 900 minutes next season.</small>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export default function ScoutPage({ player, playerId }) {
  const [clubs, setClubs] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [league, setLeague] = useState("");
  const [clubId, setClubId] = useState("");
  const [fit, setFit] = useState(null);
  const fitRequest = useRef(null);

  useEffect(() => {
    const request = new AbortController();
    getClubs(request.signal).then((items) => {
      if (!request.signal.aborted) setClubs(items);
    }).catch((error) => {
      if (!request.signal.aborted) setCatalogError(error.message);
    });
    return () => request.abort();
  }, [attempt]);

  useEffect(() => () => fitRequest.current?.abort(), []);

  function clearFit() {
    fitRequest.current?.abort();
    setFit(null);
  }

  async function scout(event) {
    event.preventDefault();
    if (!clubId) return;
    fitRequest.current?.abort();
    const request = new AbortController();
    fitRequest.current = request;
    setFit({ loading: true });
    try {
      const result = await getTeamFit(playerId, clubId, request.signal);
      if (!request.signal.aborted) setFit({ result });
    } catch (error) {
      if (!request.signal.aborted) setFit({ error: error.message });
    }
  }

  const leagues = [...new Set(clubs.map((club) => club.league))];
  return (
    <main className="report-screen scout-screen">
      <div className="report-frame">
        <div className="scout-inner">
          <header className="scout-heading"><h1>Scout</h1><span>{player.season}</span></header>
          <div className="transfer-grid">
            <PlayerCard player={player} />
            <span className="transfer-arrows" aria-hidden="true">⇄</span>
            <Panel title="Destination club">
              <form className="destination-form" onSubmit={scout}>
                <label>League
                  <select value={league} disabled={!clubs.length} onChange={(event) => {
                    clearFit();
                    setLeague(event.target.value);
                    setClubId("");
                  }}>
                    <option value="">{clubs.length || catalogError ? "Select a league" : "Loading leagues…"}</option>
                    {leagues.map((code) => <option key={code} value={code}>{leagueNames[code] || code}</option>)}
                  </select>
                </label>
                <label>Club
                  <select value={clubId} disabled={!league} onChange={(event) => {
                    clearFit();
                    setClubId(event.target.value);
                  }}>
                    <option value="">Select a club</option>
                    {clubs.filter((club) => club.league === league).map((club) => (
                      <option key={club.id} value={club.id}>{club.team}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="action-button primary-action" disabled={!clubId || fit?.loading}>Scout</button>
                {catalogError && <div role="alert">{catalogError} <button type="button" onClick={() => {
                  setCatalogError("");
                  setAttempt(attempt + 1);
                }}>Retry</button></div>}
              </form>
            </Panel>
          </div>
          <div aria-live="polite">
            {fit?.loading && <p role="status">Calculating team fit…</p>}
            {fit?.error && <p role="alert">{fit.error}</p>}
            {fit?.result && <FitCard result={fit.result} />}
          </div>
        </div>
      </div>
      <footer className="report-footer">
        <a className="action-button" href={`#/report/${encodeURIComponent(playerId)}`}><span aria-hidden="true">←</span> Player Report</a>
      </footer>
    </main>
  );
}
