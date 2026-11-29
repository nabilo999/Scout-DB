"""Three seasons of saved ratings or a comparable series from master stats."""

from pathlib import Path

import pandas as pd

from teamfit.teamfit import MIN_MINUTES_REFERENCE


# Find the CSVs beside this source file regardless of where Python was started.
PLAYER_DIR = Path(__file__).resolve().parent / "players"


class SeasonRatings:
    def __init__(self, ordered_players):
        # Build two lookups at startup. One stores precomputed scores.
        # The other stores fallback percentiles based on the master stats.
        self.saved = {}
        for name in ("players_attack_scored.csv", "players_midfield_scored.csv"):
            # Read only the columns needed to identify the row and load its rating.
            scores = pd.read_csv(PLAYER_DIR / name, usecols=[
                "understat_player_id", "season", "league", "minutes", "score",
            ]).dropna(subset=["understat_player_id"])
            # Keep ratings in the expected range. The row with the most minutes
            # goes last, so it wins if the same player, season, and league repeat.
            scored_rows = scores[scores["score"].between(0, 100)].sort_values("minutes")
            for row in scored_rows.itertuples(index=False):
                self.saved[(int(row.understat_player_id), row.season, row.league)] = row.score

        # The input is sorted by season and minutes. Keep the last row for
        # each player and season to use the league stint with the most minutes.
        primary = ordered_players.drop_duplicates(["understat_player_id", "season"], keep="last")
        # The shared minimum is 450 minutes. A row also needs a role and score.
        eligible = primary[primary["minutes"].ge(MIN_MINUTES_REFERENCE)].dropna(
            subset=["understat_player_id", "role", "role_score"]
        )
        # Compare players within the same role and season. Record the size of
        # each group on its rows so the rank can be scaled to 0 through 100.
        cohorts = eligible.groupby(["season", "role"])["role_score"]
        sizes = cohorts.transform("size")
        # Tied scores get the average of their rank positions. Subtracting
        # one shifts the ranks to start at zero. A group of one has no percentile.
        ranks = 100 * (cohorts.rank(method="average") - 1) / (sizes - 1).where(sizes > 1)
        # Keep the result in a lookup keyed by player ID and season.
        self.derived = {
            (int(row.understat_player_id), row.season): row.percentile
            for row in eligible.assign(percentile=ranks).dropna(subset=["percentile"]).itertuples(index=False)
        }

    def trend(self, player_id, season, history):
        # Create three consecutive season labels ending with the report season.
        year = int(season[:4])
        seasons = [f"{start}-{(start + 1) % 100:02d}" for start in range(year - 2, year + 1)]
        if history is None:
            # Keep all three chart slots when the player has no rating history.
            return {"source": None, "seasons": [{"season": year, "percentile": None} for year in seasons]}

        # Find the player's primary league in each season using the sorted history.
        primary = history.drop_duplicates("season", keep="last")
        leagues = dict(zip(primary["season"], primary["league"]))
        # Look up saved ratings for the seasons where the player has data.
        saved = {year: self.saved.get((player_id, year, leagues[year]))
                 for year in seasons if year in leagues}
        if saved and all(value is not None for value in saved.values()):
            values = saved
            source = "Saved performance ratings"
        else:
            # If saved ratings are incomplete, use the same fallback method
            # across the whole series so the chart uses a consistent scale.
            values = {year: self.derived.get((player_id, year)) for year in seasons}
            source = "Position percentiles from season stats"
        return {
            "source": source,
            # None becomes JSON null. The chart can show that season as missing.
            "seasons": [{"season": year, "percentile": values.get(year)} for year in seasons],
        }
