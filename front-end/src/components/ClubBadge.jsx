import { useState } from "react";

export default function ClubBadge({ name, url, fallbackUrl }) {
  const [attempt, setAttempt] = useState(0);
  const images = [url, fallbackUrl].filter(Boolean);
  const nextImage = () => setAttempt((previous) => Math.max(previous, attempt + 1));
  return (
    <span className="club-badge">
      {images[attempt] ? (
        <img key={images[attempt]} src={images[attempt]} alt={name + " badge"} referrerPolicy="no-referrer"
          onError={nextImage}
          onLoad={(event) => { if (event.currentTarget.naturalWidth < 4) nextImage(); }} />
      ) : (
        <svg
          viewBox="0 0 32 36"
          role="img"
          aria-label={name + " badge placeholder"}
        >
          <path
            d="M3 3h26v17c0 7-8 12-13 14C11 32 3 27 3 20Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <text
            x="16"
            y="23"
            textAnchor="middle"
            fill="currentColor"
            fontSize="16"
            fontWeight="bold"
          >
            {name.charAt(0)}
          </text>
        </svg>
      )}
    </span>
  );
}
