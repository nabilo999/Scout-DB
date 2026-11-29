import { buildAttributePreview } from "./attributeMetrics.js";

const compactPositions = {
  Goalkeeper: "GK", "Centre-Back": "CB", "Left-Back": "LB", "Right-Back": "RB",
  "Defensive Midfield": "DM", "Central Midfield": "CM", "Attacking Midfield": "AM",
  "Left Midfield": "LM", "Right Midfield": "RM", "Left Winger": "LW",
  "Right Winger": "RW", "Second Striker": "SS", "Centre-Forward": "ST",
};
const snapshotLabels = [
  ["Appearances", "games", "Minutes", "minutes"],
  ["Goals", "goals", "Assists", "assists"],
  ["Key Passes", "key_passes", "Shots", "shots"],
  ["Pass Accuracy", "passing_accuracy"],
];
const projectionLabels = [
  ["Minutes", "minutes"],
  ["Goals / 90", "goalsPer90"],
  ["Expected Goals / 90", "xgPer90"],
  ["Assists / 90", "assistsPer90"],
  ["Expected Assists / 90", "xAPer90"],
  ["Key Passes / 90", "key_passes_Per90"],
  ["Shots / 90", "shotsPer90"],
];
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const euros = new Intl.NumberFormat("en", {
  style: "currency", currency: "EUR", maximumFractionDigits: 0,
});

export function formatNumber(value) {
  return value == null ? "—" : number.format(value);
}

export function formatPercent(value) {
  return value == null ? "—" : `${formatNumber(value)}%`;
}

export function reportView({ player, attributes, snapshot, trend, similarity }) {
  return {
    name: player.name,
    club: player.club || "Club unavailable",
    clubBadgeUrl: player.club_badge_url,
    fallbackBadgeUrl: player.fallback_badge_url,
    photoUrl: player.photo_url,
    percentile: player.percentile == null ? null : Math.round(player.percentile),
    position: compactPositions[player.position] || player.position,
    age: player.age == null ? null : Math.floor(player.age),
    value: player.market_value_eur == null ? "—" : euros.format(player.market_value_eur),
    season: player.season,
    minutes: formatNumber(snapshot.minutes),
    snapshot: snapshotLabels.flatMap(([left, leftKey, right, rightKey]) => {
      if (snapshot[leftKey] == null && snapshot[rightKey] == null) return [];
      const leftValue = leftKey === "passing_accuracy" ? formatPercent(snapshot[leftKey]) : formatNumber(snapshot[leftKey]);
      return [right ? [left, leftValue, right, formatNumber(snapshot[rightKey])] : [left, leftValue]];
    }),
    trend,
    ...(attributes && buildAttributePreview(attributes.percentiles)),
    projections: projectionLabels
      .filter(([, key]) => similarity?.prediction?.[key] != null)
      .map(([label, key]) => [label, formatNumber(similarity.prediction[key])]),
    similar: similarity?.matches.map((match) => ({
      name: match.player, club: match.team || "—", season: match.season,
      score: formatNumber(match.distance),
    })) ?? [],
  };
}
