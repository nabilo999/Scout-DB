import { useEffect, useRef, useState } from "react";
import { useShortlist } from "../data/shortlist";
import { usePlayerReport } from "../data/usePlayerReport";
import { attributeGroups } from "../data/attributeMetrics";
import PlayerTile from "./PlayerTile";
import PlayerCard from "./PlayerCard";
import OverviewPanel from "./OverviewPanel";
import "./ShortlistPage.css";

function compareLink(id) {
  return "#/shortlist/compare?player=" + encodeURIComponent(id);
}

function ReportPreview({ report }) {
  if (report.error) return <p role="alert">{report.error} <button onClick={report.retry}>Retry</button></p>;
  if (!report.player) return <p role="status">Loading player report…</p>;
  return <PlayerCard player={report.player} />;
}

function pairs(rows) {
  return new Map(rows.flatMap(([a, valueA, b, valueB]) => b ? [[a, valueA], [b, valueB]] : [[a, valueA]]));
}

const comparisonViews = ["Season overview", "Attributes", "Projected next season", "Attribute profiles", "Rating growth"];
const attributeLabels = attributeGroups.flatMap(group => group.rows.flatMap(([a,,b]) => [a, b]));

function metricValues(player, view) {
  if (view === "Season overview") return new Map([["Overall rating", player.percentile], ...pairs(player.snapshot)]);
  if (view === "Projected next season") return new Map(player.projections);
  const attributes = pairs(player.attributes?.flatMap(group => group.rows) ?? []);
  return new Map(Array.from(attributes, ([label, value]) => [label, value == null ? null : Math.round(value)]));
}

function MetricComparison({ left, right, view }) {
  const attributes = view === "Attributes";
  const projected = view === "Projected next season";
  const a = metricValues(left, view);
  const b = metricValues(right, view);
  const labels = attributes ? attributeLabels : [...new Set([...a.keys(), ...b.keys()])];
  if (!labels.length) return <p>No next-season projections are available for either player.</p>;
  return <>
    {attributes && <p>Percentiles rank each player within their own position group. A dash means the rating is unavailable.</p>}
    {projected && (!a.size || !b.size) && <p>No next-season projection is available for {a.size ? right.name : left.name}.</p>}
    <table aria-label={view}>
      <thead><tr><th scope="col">{attributes ? "Attribute" : projected ? "Projected metric" : "Season metric"}</th>
        <th scope="col">{left.name}</th><th scope="col">{right.name}</th></tr></thead>
      <tbody>{labels.map(label => {
        const first = a.get(label);
        const second = b.get(label);
        const rank = attributes && first != null && second != null;
        return <tr key={label}><th scope="row">{label}</th>
          <td>{rank && first > second ? <strong>{first}</strong> : first ?? "—"}</td>
          <td>{rank && second > first ? <strong>{second}</strong> : second ?? "—"}</td>
        </tr>;
      })}</tbody>
    </table>
  </>;
}

function HeadToHead({ left, right }) {
  const [view, setView] = useState("Season overview");
  const heading = useRef(null);
  useEffect(() => { heading.current.focus(); }, []);
  const chartPage = view === "Attribute profiles" ? 0 : view === "Rating growth" ? 2 : null;
  return <section className="comparison-table">
    <div className="comparison-controls">
      <h2 ref={heading} tabIndex={-1}>Head-to-head</h2>
      <label>Compare by <select value={view} onChange={e => setView(e.target.value)}>
        {comparisonViews.map(name => <option key={name}>{name}</option>)}
      </select></label>
    </div>
    {chartPage == null ? <MetricComparison left={left} right={right} view={view} />
      : <div className="comparison-charts" role="region" aria-label={view} tabIndex={0}>
        <OverviewPanel player={left} page={chartPage} title={left.name} />
        <OverviewPanel player={right} page={chartPage} title={right.name} />
      </div>}
  </section>;
}

function ComparePlayers({ first, players }) {
  const [choice, setChoice] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const others = players.filter(p => p.id !== first.id);
  const opponent = others.find(p => p.id === choice);
  const left = usePlayerReport(first.id);
  const right = usePlayerReport(opponent?.id);
  return <>
    <div className="comparison-pair">
      <section>
        <div className="comparison-slot"><h2>First player</h2></div>
        <ReportPreview report={left} />
      </section>
      <section>
        <div className="comparison-slot"><label htmlFor="opponent">Compare with</label>
          <select id="opponent" value={opponent?.id || ""} disabled={!others.length}
            onChange={e => { setChoice(e.target.value); setSubmitted(false); }}>
            <option value="">Select a saved player</option>
            {others.map(p => <option key={p.id} value={p.id}>{p.name} · {p.club}</option>)}
          </select>
        </div>
        {opponent ? <ReportPreview report={right} /> : <div className="comparison-placeholder">
          {others.length ? "Choose a second player from your shortlist." : <span>Save a second player to compare. <a href="#/signing">Find a signing</a></span>}
        </div>}
      </section>
    </div>
    <div className="comparison-submit"><button type="button" className="signing-primary"
      disabled={!left.player || !right.player || submitted} onClick={() => setSubmitted(true)}>Compare</button></div>
    {submitted && left.player && right.player && <HeadToHead left={left.player} right={right.player} />}
  </>;
}

export default function ShortlistPage({ compare, firstId, onScout }) {
  const { players, error, remove } = useShortlist();
  const first = players.find(p => p.id === firstId);
  return <main className="signing-screen shortlist-screen"><div className="signing-shell">
    <header className="signing-mast"><a href="#/" aria-label="ScoutDB home"><img src="/brand/scoutdb-outlined.svg" alt="ScoutDB" /></a>
      {compare ? <a className="signing-home" href="#/shortlist">← Shortlist</a> : <a className="signing-home" href="#/">← Home</a>}
    </header>
    <div className="signing-title"><h1>{compare ? "Compare players" : "Shortlist"}</h1>
      {!compare && <span>{players.length} saved</span>}
    </div>
    {error && <p role="alert">{error}</p>}
    {compare ? (first ? <ComparePlayers key={first.id} first={first} players={players} />
      : <p className="signing-empty">This player is no longer on your shortlist. <a href="#/shortlist">Choose a saved player</a></p>)
      : <>
        {!players.length && !error && <p className="signing-empty">Your shortlist is empty. Choose <strong>Add to Shortlist</strong> on a search result or player report to save your first player.</p>}
        <div className="signing-results">{players.map(p => <PlayerTile key={p.id} player={p}>
          <button type="button" className="signing-primary" onClick={() => onScout(p)}>Scout</button>
          <a className="action-button" href={compareLink(p.id)}>Compare</a>
          <button type="button" className="shortlist-remove" aria-label={`Remove ${p.name} from shortlist`}
            onClick={() => remove(p.id)}>Remove</button>
        </PlayerTile>)}</div>
      </>}
  </div></main>;
}
