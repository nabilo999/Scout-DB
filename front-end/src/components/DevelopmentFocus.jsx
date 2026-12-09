import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { attributeGroups } from "../data/attributeMetrics";
import { getDevelopmentFocus } from "../data/scoutApi";
import "./DevelopmentFocus.css";

const labels = Object.fromEntries(attributeGroups.flatMap(group =>
  group.rows.flatMap(([left, leftId, right, rightId]) => [[leftId, left], [rightId, right]])
));

function FocusDialog({ playerId, name, season, onClose }) {
  const dialog = useRef(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  useEffect(() => {
    const request = new AbortController();
    getDevelopmentFocus(playerId, request.signal).then(data => {
      if (!request.signal.aborted) setResult(data);
    }).catch(err => {
      if (!request.signal.aborted) setError(err.message);
    });
    return () => request.abort();
  }, [playerId, attempt]);

  return createPortal(
    <dialog ref={dialog} className="focus-dialog" aria-labelledby="focus-title"
      onClose={event => { event.stopPropagation(); onClose(); }}>
      <h2 id="focus-title">Development focus</h2>
      <p className="focus-player">{name} · {season}</p>
      <button type="button" className="search-close" aria-label="Close development focus"
        onClick={() => dialog.current.close()}>×</button>
      {error ? <p role="alert">{error} <button type="button" onClick={() => {
        setError("");
        setAttempt(value => value + 1);
      }}>Retry</button></p> : !result ? <p role="status">Comparing player attributes…</p> :
        result.reason ? <p>{result.reason}</p> : <>
          <p>Largest percentile gaps against higher-rated players in the same position.</p>
          {result.comparisons.map(group => (
            <section className="focus-group" key={group.group}>
              <h3>{group.group === "league" ? `Same league · ${result.league}` : "Across the top five leagues"}</h3>
              <p>{group.size} higher-rated {group.size === 1 ? "peer" : "peers"}</p>
              {group.reason ? <p>{group.reason}</p> : (
                <table aria-label={group.where}>
                  <thead><tr><th scope="col">Focus area</th><th scope="col">Player</th><th scope="col">Peer median</th><th scope="col">Gap</th></tr></thead>
                  <tbody>{group.gaps.map(gap => <tr key={gap.attribute}>
                    <th scope="row">{labels[gap.attribute] ?? gap.attribute.replaceAll("_", " ")}</th>
                    <td>{gap.player_score}</td><td>{gap.group_median}</td><td><strong>{gap.gap} pts</strong></td>
                  </tr>)}</tbody>
                </table>
              )}
            </section>
          ))}
        </>}
    </dialog>, document.body
  );
}

export default function DevelopmentFocus({ playerId, name, season, className }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-haspopup="dialog"
      aria-label={`Improvements for ${name}`} onClick={() => setOpen(true)}>Improvements</button>
    {open && <FocusDialog playerId={playerId} name={name} season={season} onClose={() => setOpen(false)} />}
  </>;
}
