const distributionLabels = ["Offence", "Technique", "Physical", "Defense", "Stamina", "Speed"];

export function DistributionChart({ values, labels = distributionLabels }) {
  function point(value, index) {
    const angle = ((index * 60 - 90) * Math.PI) / 180;
    return [250 + Math.cos(angle) * value, 126 + Math.sin(angle) * value];
  }
  function points(data) {
    return data.map((value, index) => point(value, index).join(",")).join(" ");
  }
  return (
    <svg
      className="distribution-chart"
      viewBox="0 0 500 250"
      role="img"
      aria-label={labels.map((label, i) => label + " " + (values[i] == null ? "unavailable" : Math.round(values[i]))).join(", ")}
    >
      <polygon
        points={points([92, 92, 92, 92, 92, 92])}
        fill="#39464a"
        stroke="#26343b"
        strokeWidth="8"
      />
      <polygon
        points={points([86, 86, 86, 86, 86, 86])}
        fill="none"
        stroke="#c5ac65"
        strokeWidth="5"
      />
      {values.every((value) => value != null) ? (
        <polygon
          points={points(values.map((value) => value * 0.76))}
          fill="#ffffff12"
          stroke="#eceff0"
          strokeWidth="3"
        />
      ) : values.map((value, i) => {
        if (value == null) return null;
        const [cx, cy] = point(value * 0.76, i);
        return <circle key={labels[i]} cx={cx} cy={cy} r="4" fill="#eceff0" />;
      })}
      {labels.map((label, index) => {
        const angle = ((index * 60 - 90) * Math.PI) / 180;
        return (
          <text
            key={label}
            x={250 + Math.cos(angle) * 150}
            y={131 + Math.sin(angle) * 112}
            textAnchor="middle"
          >
            {label}{values[index] == null ? " —" : ""}
          </text>
        );
      })}
    </svg>
  );
}
export function RatingTrendChart({ trend }) {
  const plotY = (value) => 140 - value * 1.1;
  const points = trend.seasons.map(({ season, percentile }, index) => ({
    season, rating: percentile == null ? null : Math.round(percentile), x: 55 + index * 125,
  }));
  const rated = points.filter(({ rating }) => rating != null);
  const first = rated[0];
  const last = rated.at(-1);
  const change = last.rating - first.rating;
  const direction = change > 0 ? "Improving" : change < 0 ? "Declining" : "Steady";

  return (
    <>
      <svg className="trend-chart" viewBox="0 0 360 170" role="img"
        aria-label={points.map(({ season, rating }) => `${season} ${rating ?? "unavailable"}`).join(", ")}>
        {[0, 25, 50, 75, 100].map((value) => (
          <g key={value}>
            <line className="trend-grid" x1="38" x2="330" y1={plotY(value)} y2={plotY(value)} />
            <text className="trend-axis" x="31" y={plotY(value) + 4} textAnchor="end">{value}</text>
          </g>
        ))}
        {points.map(({ season, rating, x }, index) => {
          const previous = points[index - 1];
          return (
            <g key={season}>
              {rating != null && previous?.rating != null && (
                <line className="trend-line" x1={previous.x} y1={plotY(previous.rating)} x2={x} y2={plotY(rating)} />
              )}
              {rating != null && (
                <>
                  <circle className="trend-marker" cx={x} cy={plotY(rating)} r="4" />
                  <text className="trend-value" x={x} y={plotY(rating) - 9} textAnchor="middle">{rating}</text>
                </>
              )}
              <text className="trend-axis" x={x} y="159" textAnchor="middle">{season}</text>
            </g>
          );
        })}
      </svg>
      <div className="trend-summary">
        {rated.length >= 2 ? (
          <>
            <strong>{direction}</strong>
            <span>{change > 0 ? "+" : ""}{change} pts since {first.season}</span>
          </>
        ) : <strong>One rated season</strong>}
      </div>
    </>
  );
}
