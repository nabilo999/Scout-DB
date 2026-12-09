from pathlib import Path

import pandas as pd
from scout_ratings import SeasonRatings
from teamfit import teamfit

FILE = Path(__file__).parent / "Attribute Dataset" / "report_attributes_32_percentiles_2025-26.csv"
SEASON = "2025-26"
MIN_GROUP = 8      # fewer higher-rated players than this and the median means little
TOP = 2            # how many gaps to show
POSITIONS = {"D": "defenders", "M": "midfielders", "F": "forwards"}


class DevelopmentFocus:
    """Shows where a player trails the higher-rated players at his position.

    Build it once (it loads the file and the ratings), then call for_player()
    as many times as you like:

        focus = DevelopmentFocus()
        result = focus.for_player(1228)       # the player's understat_player_id
    """

    def __init__(self, data=None, ratings=None, histories=None):
        # Step 1: have the file.
        self.data = pd.read_csv(FILE) if data is None else data.copy()

        # Step 2: the percentile columns we can look at.
        self.percentile_columns = [column for column in self.data.columns if column.endswith("_percentile")]

        # Step 3: get the rating of every player (from scout_ratings.py).
        if histories is None or ratings is None:
            master = teamfit.load_players().sort_values(["season", "minutes"])
            ratings = SeasonRatings(master)
            histories = {str(int(key)): rows for key, rows in master.groupby("understat_player_id")}
        rating_of = {}                                                      # understat id -> rating
        for player_id in self.data["understat_player_id"].dropna().unique():
            history = histories.get(str(int(player_id)))
            rating_of[player_id] = ratings.trend(int(player_id), SEASON, history)["seasons"][-1]["percentile"]
        self.data["rating"] = self.data["understat_player_id"].map(rating_of)

    def find_player_id(self, name):
        # Look up a player's id from his name. Handy for testing.
        found = self.data[self.data["player"] == name]
        if found.empty:
            raise ValueError(f"No player called {name}")
        return int(found.iloc[0]["understat_player_id"])

    def for_player(self, player_id):
        """Compare one player with the higher-rated players in his group.

        Returns a dict with the player's details and a list called "comparisons",
        one for his own league and one for all leagues. Each comparison has either
        a "reason" (not enough players, nothing stands out) or a "headline" and
        the top "gaps", biggest first.
        """
        # Step 1: have the person in mind.
        rows = self.data[self.data["understat_player_id"] == player_id]
        if rows.empty:
            raise ValueError(f"No player with id {player_id}")
        player = rows.sort_values("sofascore_minutes", na_position="first").iloc[-1]

        result = {"player": player["player"], "position": player["position_group"], "league": player["league"]}
        his_rating = player["rating"]
        if pd.isna(his_rating):
            result["reason"] = "This player has no rating, so there is nothing to compare."
            return result
        result["rating"] = round(his_rating)

        # Step 2: build the two groups he can be compared with: same position, rated higher than him.
        better = self.data[(self.data["position_group"] == player["position_group"]) & (self.data["rating"] > his_rating)]
        groups = [
            ("league", "in his league", better[better["league"] == player["league"]]),    # method 1: his own league only
            ("all_leagues", "across the top five leagues", better),                       # method 2: every league
        ]

        # Run steps 5 and 6 (aka compare function) once for each group.
        result["comparisons"] = []
        for name, where, group in groups:
            comparison = {"group": name, "where": where, "size": len(group)}
            if len(group) < MIN_GROUP:
                comparison["reason"] = "Too few players to compare with."
            else:
                gaps = self.compare(player, group)
                if not gaps:
                    comparison["reason"] = "No gap found in attributes with enough data to compare."
                else:
                    comparison["headline"] = self.headline(gaps[0]["attribute"], player["position_group"], where)
                    comparison["gaps"] = gaps[:TOP]
            result["comparisons"].append(comparison)
        return result

    def compare(self, player, group):
        # Step 5: compare each of his percentiles to the group's median.
        lacking = []
        for column in self.percentile_columns:
            his_value = player[column]
            group_median = group[column].median()
            # only use attributes that enough of the group has data for (at least 5 players and 60% of the group)
            enough_data = group[column].notna().sum() >= max(5, 0.6 * len(group))
            if pd.notna(his_value) and pd.notna(group_median) and enough_data and his_value < group_median:
                lacking.append((group_median - his_value, column, his_value, group_median))

        # Step 6: biggest gap first. (gap defined by group median - his value)
        lacking = sorted(lacking, reverse=True)
        return [
            {"attribute": column.removesuffix("_percentile"), "player_score": round(his_value),
             "group_median": round(group_median), "gap": round(gap)}
            for gap, column, his_value, group_median in lacking
        ]

    def headline(self, attribute, position_group, where):
        # The sentence for the card, built from the biggest gap.
        for ending in ("_score", "_per90", "_pct"):
            attribute = attribute.removesuffix(ending)
        positions = POSITIONS.get(position_group, "players")
        return f"Focus on {attribute.replace('_', ' ')}. It's the biggest gap between you and the higher-rated {positions} {where}."


if __name__ == "__main__":
    # A quick test from the terminal: python development_focus_prototype.py
    focus = DevelopmentFocus()
    PLAYER = "Bruno Fernandes"       # hardcoded for now
    result = focus.for_player(focus.find_player_id(PLAYER))

    print(f"{result['player']} plays {result['position']} in {result['league']}")
    if "reason" in result:
        raise SystemExit(result["reason"])
    print(f"His rating is {result['rating']}")

    for comparison in result["comparisons"]:
        print(f"\n===== Compared with the {comparison['size']} higher-rated players {comparison['where']} =====")
        if "reason" in comparison:
            print(comparison["reason"])
            continue
        print(comparison["headline"])
        print("The top two gaps:")
        for gap in comparison["gaps"]:
            print(f"In {gap['attribute']:<40} His score is{gap['player_score']:>3}, group median is {gap['group_median']:>3}, gap: {gap['gap']}")
