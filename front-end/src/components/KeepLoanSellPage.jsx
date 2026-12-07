import { useEffect, useState } from "react";
import { getSquadRecommendations } from "../data/scoutApi";
import { leagueNames } from "../data/signingFilters";
import "./KeepLoanSellPage.css";

const calls = { KEEP: "Keep", LOAN: "Loan", SELL: "Sell", "NO CALL": "No call" };

function useSavedSquad(club) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    getSquadRecommendations(club, request.signal).then(data => {
      if (!request.signal.aborted) setResult({ data });
    }).catch(error => {
      if (!request.signal.aborted) setResult({ error: error.message });
    });
    return () => request.abort();
  }, [club, attempt]);
  function retry() {
    setResult({});
    setAttempt(n => n + 1);
  }
  return { ...result, retry };
}

function RequestStatus({ error, retry }) {
  return error ? <p role="alert">{error} <button onClick={retry}>Retry</button></p>
    : <p role="status">Loading squad data…</p>;
}

function Squad({ club }) {
  const { data, error, retry } = useSavedSquad(club);
  if (!data) return <RequestStatus error={error} retry={retry} />;
  return <section className="squad-results" aria-label={club + " recommendations"}>
    {Object.entries(calls).map(([call, title]) => {
      const players = data.players.filter(p => p.call === call);
      if (!players.length) return null;
      return <ul key={call} aria-label={title}>{players.map(p => <li key={p.id}>
          <div>
            <div className="squad-player-name">
              <strong>{p.name}</strong>
              <span className="squad-call" data-call={call}>{title}</span>
            </div>
            <small>{[p.position, p.age && `Age ${p.age}`].filter(Boolean).join(" · ")}</small>
          </div>
          <p>{p.reason}</p>
        </li>)}</ul>;
    })}
  </section>;
}

export default function KeepLoanSellPage() {
  const { data: clubs, error, retry } = useSavedSquad("");
  const [league, setLeague] = useState("");
  const [club, setClub] = useState("");
  const leagues = [...new Set(clubs?.map(c => c.league))].sort((a, b) =>
    (leagueNames[a] || a).localeCompare(leagueNames[b] || b));
  return <main className="signing-screen"><div className="signing-shell">
    <header className="signing-mast">
      <a href="#/" aria-label="ScoutDB home"><img src="/brand/scoutdb-outlined.svg" alt="ScoutDB" /></a>
      <a className="signing-home" href="#/">← Home</a>
    </header>
    <div className="signing-title"><h1>Keep, Loan, Sell</h1>{clubs?.length > 0 && <span>{clubs[0].season}</span>}</div>
    {!clubs ? <RequestStatus error={error} retry={retry} /> : <>
      <div className="squad-selectors">
        <label className="squad-selector">League
          <select value={league} onChange={event => {
            setLeague(event.target.value);
            setClub("");
          }}>
            <option value="">Choose a league</option>
            {leagues.map(code => <option key={code} value={code}>{leagueNames[code] || code}</option>)}
          </select>
        </label>
        <label className="squad-selector">Club
          <select value={club} disabled={!league} onChange={event => setClub(event.target.value)}>
            <option value="">Choose a club</option>
            {clubs.filter(c => c.league === league).map(c => <option key={c.club}>{c.club}</option>)}
          </select>
        </label>
      </div>
      {club && <Squad key={club} club={club} />}
    </>}
  </div></main>;
}
