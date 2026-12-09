"""Join the player snapshots and run the models behind the scouting report."""

from collections import Counter, defaultdict
from functools import lru_cache
import json
from pathlib import Path
import re
from threading import Lock
import unicodedata

import pandas as pd

from development_focus import DevelopmentFocus
from nearest_neighbors import find_similar_players, load_player_tables
from scout_appearance import SOFASCORE_IMAGES, TRANSFERMARKT_BADGES, club_palette, transfermarkt_portrait
from scout_ratings import SeasonRatings
from teamfit import teamfit
from teamfit.development import CLUB_COLS, DevelopmentModel


# Search and direct report links use this season. Older stats still feed the
# comparison model and the rating trend.
REPORT_SEASON = "2025-26"
# Build the CSV path relative to this file, using the report season in its name.
ATTRIBUTE_FILE = (
    Path(__file__).resolve().parent / "Attribute Dataset"
    / f"report_attributes_32_percentiles_{REPORT_SEASON}.csv"
)
# These master stats make up the season snapshot on the report.
SNAPSHOT_FIELDS = ("games", "minutes", "goals", "assists", "key_passes", "shots")


def search_key(value):
    # Ignore capitalization and separate accented letters from their accents.
    plain = unicodedata.normalize("NFKD", str(value).casefold())
    plain = "".join(char for char in plain if not unicodedata.combining(char))
    # Keep words and numbers, then join them with exactly one space.
    return " ".join(re.findall(r"[^\W_]+", plain))


def value_or_none(value):
    # Convert pandas missing values to None so the API sends JSON null.
    if pd.isna(value):
        return None
    # Convert a NumPy scalar to a plain Python value before returning it.
    return value.item() if hasattr(value, "item") else value


def provider_id(value):
    # CSV imports can represent an ID like 6104 as 6104.0. Use an integer
    # for provider lookups and URLs, with None for a missing ID.
    return int(value) if pd.notna(value) else None


class ScoutReports:
    def __init__(self):
        # This runs at API startup. Load the master data and the two position
        # tables so requests can reuse them from memory.
        self.players = teamfit.load_players()
        self.teams = teamfit.load_teams()
        self.destination_teams = (
            self.teams[self.teams["season"] == REPORT_SEASON]
            .sort_values(["league", "team"]).set_index("understat_team_id")
        )
        self.similarity_tables = load_player_tables()
        # Sort so each player's last row is from the newest season, with the
        # highest minutes as the deciding factor when that season has several rows.
        ordered = self.players.sort_values(["season", "minutes"])
        self.ratings = SeasonRatings(ordered)
        # FastAPI gets player IDs from URLs as strings. Use strings as the
        # lookup keys and store the full sorted history for each player.
        self.histories = {str(int(player_id)): rows for player_id, rows in ordered.groupby("understat_player_id")}
        # This separate lookup keeps just the latest row for the player card.
        latest = {
            str(int(row["understat_player_id"])): row
            for row in ordered.drop_duplicates("understat_player_id", keep="last").to_dict("records")
        }

        # Int64 is pandas' integer type that also allows missing IDs.
        attributes = pd.read_csv(ATTRIBUTE_FILE, dtype={"understat_player_id": "Int64"})
        self.development_focus = DevelopmentFocus(attributes, self.ratings, self.histories)
        self.percentile_fields = [name for name in attributes if name.endswith("_percentile")]
        # defaultdict creates an empty list or counter the first time a key is used.
        self.attributes = defaultdict(list)
        club_ids = defaultdict(Counter)
        for row in attributes.to_dict("records"):
            # Join to the master table by Understat ID when possible. Use
            # the merged identity ID for players covered only by the attribute export.
            understat_id = value_or_none(row["understat_player_id"])
            key = str(understat_id) if understat_id is not None else row["player_identity_id"]
            self.attributes[key].append(row)
            team_id = provider_id(row["sofascore_team_id"])
            if team_id is not None:
                # Record both providers' team names as possible labels for
                # this ID. Skip combined names from rows with multiple clubs.
                names = {value_or_none(row["sofascore_team"]), value_or_none(row["understat_team"])}
                for name in names:
                    if name and "," not in name:
                        club_ids[search_key(name)][team_id] += 1

        # Use the ID most often associated with each normalized club name.
        self.sofascore_clubs = {name: ids.most_common(1)[0][0] for name, ids in club_ids.items()}
        # Transfermarkt badge IDs are indexed by season, league, and club.
        self.transfermarkt_clubs = {
            (row.season, row.league, row.team): provider_id(row.tm_club_id)
            for row in self.teams.itertuples(index=False)
        }

        self.catalog = {}
        self.transfermarkt_players = {}
        # Visit each ID from either dataset once. This includes players who
        # have a current attribute row and no record in the master files.
        for key in dict.fromkeys([*self.histories, *self.attributes]):
            row = latest.get(key)
            attribute_rows = self.attributes.get(key, [])
            if row is not None:
                self.transfermarkt_players[key] = provider_id(row["tm_player_id"])
                # next() returns the first attribute row that shares the
                # player's report season and league, or None if there is no match.
                attr = next((a for a in attribute_rows
                             if a["season"] == row["season"] and a["league"] == row["league"]), None)
                player = {
                    "id": key, "name": row["player"], "club": row["team"],
                    "season": row["season"], "league": row["league"],
                    # Prefer the detailed position when Transfermarkt supplies it.
                    "position": value_or_none(row["tm_sub_position"]) or row["position_understat"],
                    "age": value_or_none(row["age_on_sep_1"]),
                    "market_value_eur": value_or_none(row["market_value_end_eur"]),
                }
            else:
                # If the player appears only in the attribute data, pick the
                # latest record and prefer the one with more Sofascore minutes.
                attr = max(attribute_rows, key=lambda a: (
                    a["season"], value_or_none(a["sofascore_minutes"]) or 0
                ))
                player = {
                    "id": key, "name": attr["player"],
                    "club": value_or_none(attr["sofascore_team"]) or value_or_none(attr["understat_team"]),
                    "season": attr["season"], "league": attr["league"],
                    "position": attr["position_group"], "age": None, "market_value_eur": None,
                }
            # Make missing club names and positions safe for the JSON response.
            player["club"] = value_or_none(player["club"])
            player["position"] = value_or_none(player["position"])
            # Keep all known spellings for search, while the report keeps
            # the display name chosen above. The asterisk expands the list.
            aliases = [player["name"], *(a["player"] for a in attribute_rows)]
            if row is not None and pd.notna(row["tm_name"]):
                aliases.append(row["tm_name"])
            self.catalog[key] = (player, attr, {search_key(name) for name in aliases})

        # Build an allowlist shared by search and the direct report routes.
        self.report_player_ids = {
            key for key, (player, _, _) in self.catalog.items() if player["season"] == REPORT_SEASON
        }
        # Club Fit loads its model on demand. The lock lets only one request
        # at a time initialize and use that shared model.
        self.model = None
        self.model_lock = Lock()

    def search(self, query):
        # Apply the same normalization to the user's text as to saved aliases.
        query = search_key(query)
        if not query:
            return []
        tokens = query.split()
        matches = []
        for key in self.report_player_ids:
            # A catalog entry has three parts. The underscore skips the
            # attribute row because search only needs the player and aliases.
            player, _, aliases = self.catalog[key]
            # Exact matches rank first. Names that begin with the query rank next.
            if query in aliases:
                rank = 0
            elif any(alias.startswith(query) for alias in aliases):
                rank = 1
            # A partial search can match if every typed token starts a word
            # in the same alias. Those matches rank after the first two kinds.
            elif any(all(any(word.startswith(token) for word in alias.split()) for token in tokens)
                     for alias in aliases):
                rank = 2
            else:
                continue
            matches.append((rank, player))
        # Break ties by display name, then by ID so the order is predictable.
        matches.sort(key=lambda match: (
            match[0], match[1]["name"].casefold(), match[1]["id"]
        ))
        # Make a new dictionary for each result and add the exact-match flag.
        # React uses that flag when deciding whether the search has a clear match.
        return [{**player, "exact_match": rank == 0} for rank, player in matches[:12]]

    @lru_cache(maxsize=1)
    def signing_catalog(self):
        """Current reportable players, with the same ratings and attributes as their reports."""
        by_provider = {}
        for club in self.destination_teams.itertuples():
            provider_id = self.sofascore_clubs.get(search_key(club.team))
            if provider_id:
                by_provider[(club.league, provider_id)] = club.team

        records = []
        for key in sorted(self.report_player_ids):
            player, attr, _ = self.catalog[key]
            history = self.histories.get(key)
            row = history.iloc[-1] if history is not None else {}
            trend = self.ratings.trend(int(key) if history is not None else None, REPORT_SEASON, history)
            club = player["club"] or ""
            if history is None and attr is not None:
                club = by_provider.get((player["league"], attr["sofascore_team_id"]), club)
            group = value_or_none(row.get("tm_position"))
            role = value_or_none(row.get("tm_sub_position"))
            codes = re.findall(r"\b(?:GK|D|M|F)\b", player["position"] or "")
            names = {"GK": "Goalkeeper", "D": "Defender", "M": "Midfield", "F": "Attack"}
            records.append({
                "id": key, "name": player["name"], "league": player["league"],
                "teams": [name.strip() for name in club.split(",") if name.strip()],
                **self.club_badges(key),
                "positions": [group] if group else [names[c] for c in codes], "role": role,
                "country": value_or_none(row.get("citizenship")),
                "age": int(player["age"]) if player["age"] is not None else None,
                "value": player["market_value_eur"], "rating": value_or_none(trend["seasons"][-1]["percentile"]),
                "attributes": [value_or_none(attr[field]) for field in self.percentile_fields] if attr else [],
            })
        records.sort(key=lambda item: (search_key(item["name"]), item["id"]))
        return {"season": REPORT_SEASON, "metrics": [f.removesuffix("_percentile") for f in self.percentile_fields],
                "players": records}

    def club_ids(self, key):
        player, attr, _ = self.catalog[key]
        # For records that list several clubs, use the last club listed for branding.
        name = (player["club"] or "").rsplit(",", 1)[-1].strip()
        sofascore_id = self.sofascore_clubs.get(search_key(name))
        if sofascore_id is None and attr is not None:
            # The player's attribute row can provide the ID if the name lookup misses.
            sofascore_id = provider_id(attr["sofascore_team_id"])
        return sofascore_id, self.transfermarkt_clubs.get((player["season"], player["league"], name))

    def colors(self, key):
        # The asterisk passes the two IDs as separate arguments to the color helper.
        return club_palette(*self.club_ids(key))

    def club_badges(self, key):
        sofascore_id, transfermarkt_id = self.club_ids(key)
        fallback = f"{TRANSFERMARKT_BADGES}/{transfermarkt_id}.png" if transfermarkt_id is not None else None
        return {
            "club_badge_url": f"{SOFASCORE_IMAGES}/team/{sofascore_id}/image" if sofascore_id is not None else fallback,
            "fallback_badge_url": fallback if sofascore_id is not None else None,
        }

    def portrait(self, key):
        # Check the newest attribute rows first for a Sofascore image link.
        for row in sorted(self.attributes.get(key, []), key=lambda item: item["season"], reverse=True):
            url = value_or_none(row["player_photo_url"])
            if url and url.startswith(f"{SOFASCORE_IMAGES}/player/"):
                return url
        # Transfermarkt can supply a photo when the attribute CSV has no link.
        transfermarkt_id = self.transfermarkt_players.get(key)
        return transfermarkt_portrait(transfermarkt_id) if transfermarkt_id is not None else None

    # Keep recent finished reports in memory. A repeat request can reuse a
    # result that already has its historical comparisons.
    @lru_cache(maxsize=256)
    def report(self, key):
        player, attr, _ = self.catalog[key]
        history = self.histories.get(key)
        snapshot = {}
        similarity = None
        if history is not None:
            # The history is sorted. The last row supplies the season snapshot.
            row = history.iloc[-1]
            snapshot = {field: value_or_none(row[field]) for field in SNAPSHOT_FIELDS}
            try:
                # Call the model directly with the selected ID, season, and
                # league. Use the tables already in memory and return data only.
                similarity = find_similar_players(
                    player["name"], player_id=int(key), season=player["season"], league=player["league"],
                    tables=self.similarity_tables, show_graph=False, save_graph=False,
                    return_report=True, verbose=False,
                )
            except ValueError as error:
                # Known coverage errors leave comparisons empty. Other errors
                # are raised so they can be noticed and fixed.
                if not str(error).startswith(("Player not found:", "No earlier players", "No other players")):
                    raise
        if attr is not None:
            # A player covered only by the attribute data can still show
            # Sofascore minutes. Passing accuracy comes from the same export.
            if not snapshot:
                snapshot["minutes"] = value_or_none(attr["sofascore_minutes"])
            snapshot["passing_accuracy"] = value_or_none(attr["passing_accuracy_pct"])
        # The trend supplies the three chart points and the headline rating.
        trend = self.ratings.trend(int(key) if history is not None else None, player["season"], history)
        # FastAPI turns this dictionary into JSON. Each top-level key serves
        # one part of the report.
        return {
            "player": {
                **player,
                # The last trend point is the same number shown on the card.
                "percentile": trend["seasons"][-1]["percentile"],
                # The portrait route chooses a provider. For badges, give the
                # browser the preferred provider and a fallback when available.
                "photo_url": f"/api/scout/portrait/{key}",
                **self.club_badges(key),
            },
            # Strip the CSV suffix so React can look up the scores by metric name.
            "attributes": None if attr is None else {
                "season": attr["season"], "position_group": attr["position_group"],
                "percentiles": {name.removesuffix("_percentile"): value_or_none(attr[name])
                                for name in self.percentile_fields},
            },
            "snapshot": snapshot,
            "trend": trend,
            "similarity": similarity,
        }

    def destination_clubs(self):
        return [
            {"id": club_id, "team": row.team, "league": row.league}
            for club_id, row in self.destination_teams.iterrows()
        ]

    def development_model(self):
        # Call under model_lock because scoring also populates model caches.
        if self.model is None:
            self.model = DevelopmentModel.cached(self.players, self.teams)
        return self.model

    @lru_cache(maxsize=512)
    def team_fit(self, key, club_id):
        club = self.destination_teams.loc[club_id]
        season = club["season"]
        history = self.histories.get(key)
        if history is None or history["role"].dropna().empty:
            return {"reason": "Team Fit needs a recorded playing position and club history for this player."}

        player_id = int(key)
        context, ranks = teamfit.rank_clubs(
            player_id, self.players, self.teams, season=season,
            leagues=[club["league"]], include_current=True,
        )
        if context["history"].empty:
            return {"reason": "No matching club history is available for this player."}
        selected = ranks.loc[ranks["team"] == club["team"]].iloc[0]
        result = {field: value_or_none(selected[field]) for field in (
            "team", "league", "fit", "style", "need", "formation", "level", "most_used_formation", "why",
        )}
        result["development"] = None
        if context["role"] not in teamfit.ROLE_METRICS:
            return result
        with self.model_lock:
            model = self.development_model()
            candidates = model.seasons.loc[
                (model.seasons["understat_player_id"] == player_id) & (model.seasons["season"] == season)
            ].dropna(subset=["role_score", "age_on_sep_1", *["own_" + col for col in CLUB_COLS]])
            if not candidates.empty:
                candidate = candidates.iloc[0]
                scored, _ = model.score(candidates, club, candidate["role"])
                result["development"] = {
                    field: value_or_none(scored.iloc[0][field])
                    for field in ("projected", "develop", "blueprint", "plays_like")
                }
                result["development"]["evidence"] = model.evidence(model.lookalikes(candidate), club)
        return result

    # Club Fit is a separate endpoint. Its rankings use their own cache.
    @lru_cache(maxsize=256)
    def club_fit(self, key):
        player, _, _ = self.catalog[key]
        history = self.histories.get(key)
        season = player["season"]
        if history is None:
            return {"season": season, "clubs": [], "reason": "No player history for club fit."}
        # This model uses the numeric Understat ID and needs a score for
        # the player's role in the report season.
        player_id = int(key)
        rows = history[history["season"] == season]
        if rows.empty or pd.isna(rows.iloc[-1]["role_score"]):
            return {"season": season, "clubs": [], "reason": "Club fit is unavailable for this position."}
        with self.model_lock:
            # A lock keeps requests from loading or training the same shared
            # model at the same time.
            self.development_model()
            model_row = self.model.seasons[
                (self.model.seasons["understat_player_id"] == player_id)
                & (self.model.seasons["season"] == season)
            ].iloc[0]
            if pd.isna(model_row["own_strength_z"]):
                return {"season": season, "clubs": [], "reason": "No matching club profile for this season."}
            # Compute style-fit scores and development projections separately.
            _, fit = teamfit.rank_clubs(player_id, self.players, self.teams, season=season)
            projections = self.model.club_ranking(player_id, season)
        # Keep up to eight projected clubs and attach style scores by club and league.
        ranking = projections.merge(
            fit[["team", "league", "fit"]], on=["team", "league"], how="left",
        ).head(8)
        # Use pandas' JSON conversion to handle missing values, then return
        # the rows as a Python list for FastAPI to serialize in the response.
        return {"season": season, "clubs": json.loads(ranking.to_json(orient="records"))}


# Return the same service object for every request in this Python process.
@lru_cache(maxsize=1)
def get_scout_reports():
    return ScoutReports()
