import { PlayerPortrait } from "./Artwork";

export default function PlayerTile({ player, selected, onSelect, badge, children }) {
  const content = <>
    <span className="result-face"><PlayerPortrait name={player.name} url={`/api/scout/portrait/${encodeURIComponent(player.id)}`} loading="lazy" /></span>
    <span className="result-copy">{!badge && <span className="result-club">{player.club}</span>}
      <strong>{player.name}</strong><span className="result-meta">{player.age == null ? "Age unavailable" : `Age ${player.age}`} · {player.position}</span>
    </span>
    {badge && <span className="result-badge" title={player.club}>{badge}</span>}
  </>;
  return <article className={selected ? "signing-result selected" : "signing-result"}>
    {onSelect ? <button type="button" className="result-details" aria-expanded={selected}
      aria-label={`Select ${player.name}, ${player.club}`} onClick={onSelect}>{content}</button>
      : <div className="result-details">{content}</div>}
    {children && <div className="result-actions">{children}</div>}
  </article>;
}
