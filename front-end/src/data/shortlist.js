import { useEffect, useState } from "react";

const prefix = "scoutdb.shortlist.v1.";
const changed = "scoutdb-shortlist-changed";

function readPlayers() {
  const players = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const p = JSON.parse(localStorage.getItem(key));
      if (p && typeof p.id === "string" && key === prefix + p.id && typeof p.name === "string"
        && typeof p.club === "string" && typeof p.position === "string"
        && (p.age == null || Number.isFinite(p.age))) players.push(p);
    } catch {
      // One invalid entry should not hide the rest of the list.
    }
  }
  return players.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

function snapshot() {
  try { return { players: readPlayers(), error: "" }; }
  catch { return { players: [], error: "Browser storage is unavailable. Allow site storage to use the shortlist." }; }
}

export function useShortlist() {
  const [state, setState] = useState(snapshot);
  useEffect(() => {
    function refresh() { setState(snapshot()); }
    function onStorage(event) {
      if (event.key == null || event.key.startsWith(prefix)) refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener(changed, refresh);
    refresh();
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(changed, refresh);
    };
  }, []);

  function save(player) {
    try {
      const { id, name, club, position, age } = player;
      localStorage.setItem(prefix + id, JSON.stringify({ id, name, club, position, age }));
      window.dispatchEvent(new Event(changed));
    } catch { setState(s => ({ ...s, error: "Could not save this player. Check your browser’s site storage." })); }
  }
  function remove(id) {
    try {
      localStorage.removeItem(prefix + id);
      window.dispatchEvent(new Event(changed));
    } catch { setState(s => ({ ...s, error: "Could not remove this player from browser storage." })); }
  }
  return { ...state, save, remove };
}
