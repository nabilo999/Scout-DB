import { useEffect, useMemo, useRef, useState } from "react";
import { getSignings } from "../data/scoutApi";
import { attributes, filterQuery, leagueNames, matchingPlayers, optionsFor, positionNames, readFilters } from "../data/signingFilters";
import { attributeGroups } from "../data/attributeMetrics";
import PlayerTile from "./PlayerTile";
import ClubBadge from "./ClubBadge";
import ShortlistButton from "./ShortlistButton";
import "./SigningPage.css";

function FilterCard({ title, icon, children }) {
  return <section className="signing-filter" aria-label={title}>
    <header><h2>{title}</h2><img src={`/icons/phosphor/${icon}-duotone.svg`} alt="" /></header>
    <div className="filter-fields">{children}</div>
  </section>;
}

function SelectField({ label, value, onChange, options, names = {}, any }) {
  return <label className="signing-field"><span>{label}</span>
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{any}</option>
      {options.map(option => <option value={option} key={option}>{names[option] || option}</option>)}
    </select>
  </label>;
}

function RangeFields({ label, min, max, onMin, onMax, step = 1 }) {
  return <div className="filter-range">
    <label className="signing-field"><span>Minimum</span>
      <input type="number" aria-label={`Minimum ${label}`} min="0" max={max || undefined} step={step}
        placeholder="Any" value={min} onChange={e => onMin(e.target.value)} />
    </label>
    <label className="signing-field"><span>Maximum</span>
      <input type="number" aria-label={`Maximum ${label}`} min={min || 0} step={step}
        placeholder="Any" value={max} onChange={e => onMax(e.target.value)} />
    </label>
  </div>;
}

function AttributeRules({ rules, onChange }) {
  function update(index, field, value) {
    onChange(rules.map((rule, i) => i === index ? { ...rule, [field]: value } : rule));
  }
  return <>
    {rules.map((rule, index) => <div className="attribute-rule" key={index}>
      <label className="signing-field"><span>Attribute</span>
        <select required value={rule.key} aria-label={`Attribute ${index + 1}`}
          onChange={e => update(index, "key", e.target.value)}>
          <option value="">Choose…</option>
          {attributeGroups.map(({ title }) => <optgroup label={title} key={title}>
            {attributes.filter(a => a.group === title).map(a =>
              <option value={a.key} key={a.key} disabled={rules.some((other,i) => i !== index && other.key === a.key)}>{a.label}</option>
            )}
          </optgroup>)}
        </select>
      </label>
      <label className="signing-field"><span>Min.</span>
        <input type="number" list="percentile-presets" required min="0" max="100" step="1"
          aria-label={`Attribute ${index + 1} minimum percentile`} value={rule.minimum}
          onChange={e => update(index, "minimum", e.target.value)} />
      </label>
      <button type="button" className="remove-rule" aria-label={`Remove attribute ${index + 1}`}
        onClick={() => onChange(rules.filter((_, i) => i !== index))}>×</button>
    </div>)}
    {rules.length < 3 && <button type="button" className="add-rule"
      onClick={() => onChange([...rules, { key: "", minimum: "70" }])}>＋ Add attribute</button>}
  </>;
}

function SigningFilters({ catalog, query }) {
  const [f, setFilters] = useState(() => readFilters(query));
  function update(key, value) {
    setFilters(previous => ({ ...previous, [key]: value }));
  }
  const { players } = catalog;
  const positions = useMemo(() => optionsFor(players,"positions"), [players]);
  const roles = useMemo(() => optionsFor(players,"role", p => !f.position || p.positions.includes(f.position)), [players,f.position]);
  const countries = useMemo(() => optionsFor(players,"country"), [players]);
  const leagues = useMemo(() => optionsFor(players,"league"), [players]);
  const teams = useMemo(() => optionsFor(players,"teams", p => !f.league || p.league === f.league), [players,f.league]);
  const count = matchingPlayers(catalog, f).length;
  function submit(event) {
    event.preventDefault();
    const suffix = filterQuery(f);
    window.history.replaceState(null, "", "#/signing" + suffix);
    window.location.hash = "/signing/results" + suffix;
  }
  return <form onSubmit={submit}>
    <div className="signing-grid">
      <FilterCard title="Position & role" icon="strategy">
        <SelectField label="Position" any="Any position" options={positions} names={positionNames} value={f.position}
          onChange={position => setFilters({ ...f, position, role: "" })} />
        <SelectField label="Role" any="Any role" options={roles} value={f.role} onChange={v => update("role",v)} />
      </FilterCard>
      <FilterCard title="Percentile rating" icon="chart-bar">
        <label className="signing-field"><span>Minimum overall rating</span>
          <input type="number" min="0" max="100" step="1" list="percentile-presets" placeholder="Any rating"
            value={f.rating} onChange={e => update("rating", e.target.value)} />
        </label>
      </FilterCard>
      <FilterCard title="Age" icon="calendar-blank">
        <RangeFields label="age" min={f.minAge} max={f.maxAge} onMin={v => update("minAge",v)} onMax={v => update("maxAge",v)} />
      </FilterCard>
      <FilterCard title="Attributes" icon="sliders-horizontal">
        <AttributeRules rules={f.rules} onChange={rules => update("rules",rules)} />
      </FilterCard>
      <FilterCard title="Transfer value" icon="coins">
        <p className="value-unit">Estimated value in € millions</p>
        <RangeFields label="value in millions" min={f.minValue} max={f.maxValue} step="any"
          onMin={v => update("minValue",v)} onMax={v => update("maxValue",v)} />
      </FilterCard>
      <FilterCard title="Country" icon="globe-hemisphere-west">
        <SelectField label="Nationality" any="Any country" options={countries} value={f.country} onChange={v => update("country",v)} />
      </FilterCard>
      <FilterCard title="League" icon="trophy">
        <SelectField label="Competition" any="Any league" options={leagues} names={leagueNames} value={f.league}
          onChange={league => setFilters({ ...f, league, team: "" })} />
      </FilterCard>
      <FilterCard title="Team" icon="shield-chevron">
        <SelectField label="Club" any="Any team" options={teams} value={f.team} onChange={v => update("team",v)} />
      </FilterCard>
    </div>
    <datalist id="percentile-presets">{[60,70,80,90].map(n => <option key={n} value={n} />)}</datalist>
    <footer className="signing-submit">
      <span role="status"><strong>{count.toLocaleString()}</strong> {count === 1 ? "match" : "matches"}</span>
      <button type="button" className="signing-reset" onClick={() => setFilters(readFilters(""))}>Reset filters</button>
      <button className="signing-primary" type="submit">Submit Search <span aria-hidden="true">→</span></button>
    </footer>
  </form>;
}

const batchSize = 30;
function SigningResults({ catalog, query, onScout }) {
  const matches = useMemo(() => matchingPlayers(catalog, readFilters(query)), [catalog, query]);
  const [selected, select] = useState(null);
  const [limit, setLimit] = useState(batchSize);
  const more = useRef(null);
  const hasMore = limit < matches.length;
  useEffect(() => {
    if (!hasMore || !more.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        observer.disconnect();
        setLimit(n => n + batchSize);
      }
    }, { rootMargin: "160px" });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [hasMore, limit]);
  return <>
    <div className="results-toolbar">
      <p role="status"><strong>{matches.length.toLocaleString()}</strong> {matches.length === 1 ? "player" : "players"}</p>
      <a href={`#/signing${query ? "?" + query : ""}`}>Edit filters</a>
    </div>
    {matches.length === 0 && <p className="signing-empty">No players match these filters. Try a lower threshold or a wider range.</p>}
    <div className="signing-results">{matches.slice(0,limit).map(player => {
      const active = selected === player.id;
      const position = player.role || player.positions.map(p => positionNames[p] || p).join(" / ") || "Position unavailable";
      const tile = { id: player.id, name: player.name, age: player.age, position, club: player.teams.join(" / ") || "Club unavailable" };
      const badgeClub = player.teams.at(-1) || tile.club;
      return <PlayerTile key={player.id} player={tile} selected={active} onSelect={() => select(active ? null : player.id)}
        badge={<ClubBadge name={badgeClub} url={player.club_badge_url} fallbackUrl={player.fallback_badge_url} />}>
        {active && <>
          <button type="button" className="signing-primary" onClick={() => onScout(player)}>Scout <span aria-hidden="true">→</span></button>
          <ShortlistButton player={tile} />
        </>}
      </PlayerTile>;
    })}</div>
    {hasMore && <button className="load-signings" type="button" ref={more} onClick={() => setLimit(n => n + batchSize)}>Load more players</button>}
  </>;
}

export default function SigningPage({ results, query, onScout }) {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    getSignings().then(data => {
      if (active) setCatalog(data);
    }).catch(error => {
      if (active) setError(error.message);
    });
    return () => { active = false; };
  }, [attempt]);
  return <main className="signing-screen">
    <div className="signing-shell">
      <header className="signing-mast"><a href="#/" aria-label="ScoutDB home"><img src="/brand/scoutdb-outlined.svg" alt="ScoutDB" /></a>
        <a className="signing-home" href="#/">← Home</a>
      </header>
      <div className="signing-title"><h1>{results ? "Search results" : "Find a signing"}</h1>
        {catalog && <span>{catalog.season.replace("-","–")}</span>}
      </div>
      {error ? <p role="alert">{error} <button type="button" onClick={() => {setError(""); retry(n => n+1);}}>Retry</button></p>
        : !catalog ? <p role="status">Loading players…</p>
        : results ? <SigningResults key={query} catalog={catalog} query={query} onScout={onScout} />
        : <SigningFilters key={query} catalog={catalog} query={query} />}
    </div>
  </main>;
}
