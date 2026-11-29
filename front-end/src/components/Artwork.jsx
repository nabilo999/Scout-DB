import { useState } from "react";

export function ScoutLogo() {
  return (
    <div className="scout-logo" aria-label="ScoutDB">
      <span className="logo-scout">SCOUT</span><span className="logo-db">DB</span>
    </div>
  );
}

// One local, reusable silhouette for every player placeholder.
function PersonIcon({ className, label }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
    >
      <circle cx="50" cy="32" r="18" fill="currentColor" />
      <path d="M15 91v-9c0-18 15-29 35-29s35 11 35 29v9Z" fill="currentColor" />
    </svg>
  );
}

function Portrait({ name, url }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <PersonIcon className="player-portrait" label={name + " silhouette"} />;
  }
  return (
    <img className="player-portrait" src={url} alt={name + " photo"}
      decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}
      onLoad={(event) => { if (event.currentTarget.naturalWidth < 4) setFailed(true); }} />
  );
}

export function PlayerPortrait({ name, url }) {
  return <Portrait key={url} name={name} url={url} />;
}
