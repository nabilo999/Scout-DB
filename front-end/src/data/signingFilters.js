import { attributeGroups } from "./attributeMetrics";

export const attributes = attributeGroups.flatMap(({ title, rows }) =>
  rows.flatMap(([left, leftKey, right, rightKey]) => [
    { group: title, key: leftKey, label: left }, { group: title, key: rightKey, label: right },
  ])
);

const fields = ["position", "role", "country", "league", "team", "minAge", "maxAge", "rating", "minValue", "maxValue"];
export const leagueNames = {
  EPL: "Premier League", ESP: "La Liga", GER: "Bundesliga", ITA: "Serie A", FRA: "Ligue 1",
};
export const positionNames = { Midfield: "Midfielder", Attack: "Forward" };

export function readFilters(query) {
  const params = new URLSearchParams(query);
  const filters = Object.fromEntries(fields.map(key => [key, params.get(key) || ""]));
  const rules = [];
  for (const entry of params.getAll("attribute")) {
    const [key, minimum] = entry.split(":");
    if (rules.length < 3 && attributes.some(a => a.key === key) && !rules.some(a => a.key === key)
      && /^\d{1,3}$/.test(minimum) && Number(minimum) <= 100) {
      rules.push({ key, minimum });
    }
  }
  return { ...filters, rules };
}

export function filterQuery(filters) {
  const params = new URLSearchParams();
  for (const key of fields) if (filters[key] !== "") params.set(key, filters[key]);
  for (const rule of filters.rules) if (rule.key) params.append("attribute", rule.key + ":" + rule.minimum);
  return params.size ? "?" + params.toString() : "";
}

export function optionsFor(players, field, predicate = () => true) {
  return [...new Set(players.filter(predicate).flatMap(p => p[field]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
}

function inRange(value, min, max, unit = 1) {
  if (min === "" && max === "") return true;
  return value != null && (min === "" || value >= Number(min) * unit)
    && (max === "" || value <= Number(max) * unit);
}

export function matchingPlayers({ players, metrics }, f) {
  const rules = f.rules.filter(rule => rule.key).map(rule => ({
    index: metrics.indexOf(rule.key), minimum: Number(rule.minimum),
  }));
  return players.filter(p =>
    (!f.position || p.positions.includes(f.position)) && (!f.role || p.role === f.role)
    && (!f.country || p.country === f.country) && (!f.league || p.league === f.league)
    && (!f.team || p.teams.includes(f.team)) && inRange(p.age, f.minAge, f.maxAge)
    && inRange(p.rating, f.rating, "") && inRange(p.value, f.minValue, f.maxValue, 1e6)
    && rules.every(({ index, minimum }) => p.attributes[index] != null && p.attributes[index] >= minimum)
  );
}
