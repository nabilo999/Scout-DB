import { useEffect, useState } from "react";
import { ScoutLogo } from "./Artwork";
import { searchPlayers } from "../data/scoutApi";

export default function Landing({ onScout }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const term = query.trim();
  const current = results?.term === term ? results : null;

  useEffect(() => {
    if (term.length < 2) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const players = await searchPlayers(term, request.signal);
        if (!request.signal.aborted) setResults({ term, players });
      } catch (error) {
        if (!request.signal.aborted) setResults({ term, error: error.message });
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [term]);

  const exactMatches = current?.players?.filter((player) => player.exact_match) ?? [];
  const selected = exactMatches.length === 1 ? exactMatches[0]
    : current?.players?.length === 1 ? current.players[0] : null;

  function submit(event) {
    event.preventDefault();
    if (selected) onScout(selected);
  }
  return (
    <main className="landing">
      <div className="corner corner-top" aria-hidden="true">
        <i />
        <b />
        <span />
      </div>
      <div className="corner corner-bottom" aria-hidden="true">
        <i />
        <b />
        <span />
      </div>
      <section className="search-content" aria-label="Scout a player">
        <ScoutLogo />
        <form className="search-frame" onSubmit={submit}>
          <div className="search-inner">
            <label className="sr-only" htmlFor="player-search">
              Who are you looking for?
            </label>
            <input
              id="player-search"
              placeholder="What are you looking for?"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              maxLength={80}
              required
            />
            <button type="submit" disabled={!selected}>
              Scout <span aria-hidden="true">▸</span>
            </button>
          </div>
        </form>
        {term.length >= 2 && !current && <p className="search-message" role="status">Searching players…</p>}
        {current?.error && <p className="search-message" role="alert">{current.error}</p>}
        {current?.players?.length === 0 && <p className="search-message" role="status">No players found.</p>}
        {current?.players?.length > 0 && (
          <ul className="search-results" aria-label="Matching players">
            {current.players.map((player) => (
              <li key={player.id}>
                <button type="button" onClick={() => onScout(player)}>
                  <strong>{player.name}</strong>
                  <span>{[player.club, player.season].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
