import { useEffect, useRef, useState } from "react";
import { ScoutLogo } from "./Artwork";
import ScoutInfoDialog from "./ScoutInfoDialog";
import { searchPlayers } from "../data/scoutApi";

const menu = [
  { id: "search", lines: ["Search", "Player"], icon: <img src="/icons/phosphor/magnifying-glass-bold.svg" alt="" /> },
  { id: "signing", lines: ["Find a", "Signing"], icon: <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 28H3L10 4h18l-4 13M12 10h12m-13 4h11m-12 4h8m-9 4h6m2 6 2-6 10-10 3 3-10 10-5 3Z" /></svg> },
  { id: "shortlist", lines: ["Shortlist"], icon: <img src="/icons/phosphor/clipboard-text-fill.svg" alt="" /> },
  { id: "keep-loan-sell", lines: ["Keep", "Loan Sell"], icon: <img src="/icons/phosphor/arrows-left-right-fill.svg" alt="" /> },
  { id: "guide", lines: ["Guide"], icon: <img src="/icons/phosphor/book-open-text-duotone.svg" alt="" /> },
  { id: "about", lines: ["About", "ScoutDB"], icon: <span className="menu-db">DB</span> },
];

const dialogs = new Set(["search", "guide", "about"]);

export default function Landing({ page, onOpen, onClose, onScout }) {
  return (
    <main className="landing">
      <div className="corner corner-top" aria-hidden="true"><i /><b /><span /></div>
      <div className="corner corner-bottom" aria-hidden="true"><i /><b /><span /></div>
      <div className="landing-content">
        <ScoutLogo />
        <nav className="landing-menu" aria-label="ScoutDB features">
          {menu.map(({ id, lines, icon }) => (
            <button
              key={id}
              type="button"
              className="menu-button"
              aria-haspopup={dialogs.has(id) ? "dialog" : undefined}
              onClick={() => onOpen(id)}
            >
              <span className="menu-label">
                {lines.map((line) => <span key={line}>{line}</span>)}
              </span>
              <span className="menu-icon" aria-hidden="true">{icon}</span>
            </button>
          ))}
        </nav>
      </div>
      {page === "search" && <PlayerSearchDialog onClose={onClose} onScout={onScout} />}
      {(page === "guide" || page === "about") &&
        <ScoutInfoDialog key={page} page={page} onClose={onClose} />}
    </main>
  );
}

function PlayerSearchDialog({ onClose, onScout }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const term = query.trim();
  const current = results?.term === term ? results : null;

  useEffect(() => {
    dialog.current.showModal();
  }, []);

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
    <dialog ref={dialog} className="search-dialog" aria-labelledby="search-title" onClose={onClose}>
      <h1 id="search-title">Search Player</h1>
      <p>Look up a player by name.</p>
      <form className="search-frame" onSubmit={submit}>
        <div className="search-inner">
          <label className="sr-only" htmlFor="player-search">Player name</label>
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
      <div className="search-feedback">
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
      </div>
      <button className="search-close" type="button" aria-label="Close player search"
        onClick={() => dialog.current.close()}>×</button>
    </dialog>
  );
}
