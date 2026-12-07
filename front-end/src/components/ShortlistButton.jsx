import { useShortlist } from "../data/shortlist";

export default function ShortlistButton({ player }) {
  const { players, save, error } = useShortlist();
  const saved = players.some(p => p.id === player.id);
  return <>
    {saved ? <a className="action-button" href="#/shortlist">View Shortlist</a>
      : <button type="button" className="action-button" onClick={() => save(player)}>Add to Shortlist</button>}
    {error && <span role="alert">{error}</span>}
  </>;
}
