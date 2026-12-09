async function getJson(path, signal) {
  let response;
  try {
    response = await fetch(`/api/scout${path}`, { signal });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("The scouting API could not be reached.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : "The scouting API is unavailable.");
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The scouting API is unavailable.");
  }
  return response.json();
}

export function searchPlayers(query, signal) {
  return getJson(`/players?q=${encodeURIComponent(query)}`, signal);
}

let signingCatalog;

export function getSignings() {
  // All searches in this session share the same season snapshot.
  if (!signingCatalog) {
    signingCatalog = getJson("/signings").catch(error => {
      signingCatalog = null;
      throw error;
    });
  }
  return signingCatalog;
}

export function getReport(id, signal) {
  return getJson(`/report/${encodeURIComponent(id)}`, signal);
}

export function getDevelopmentFocus(id, signal) {
  return getJson(`/report/${encodeURIComponent(id)}/development-focus`, signal);
}

export function getClubColors(id, signal) {
  return getJson(`/report/${encodeURIComponent(id)}/club-colors`, signal);
}

export function getClubs(signal) {
  return getJson("/clubs", signal);
}

export function getSquadRecommendations(club, signal) {
  const query = club ? `?club=${encodeURIComponent(club)}` : "";
  return getJson("/keep-loan-sell" + query, signal);
}

export function getTeamFit(playerId, clubId, signal) {
  return getJson(`/report/${encodeURIComponent(playerId)}/team-fit/${encodeURIComponent(clubId)}`, signal);
}
