"""Keep, Loan, Sell: a recommendation for every player in a club's squad.

Machine learning predicts each player's future, and football logic turns the
predictions into a call:

  age curves   Learned per position from 12 seasons: how much a regular's role
               score is expected to change at each age. They define when a
               player is young (still expected to gain 0.2+ before his peak),
               at his peak, or declining.
  next_score   Ridge regression: his role score next season, from his last two
               seasons (scores, minutes, trend), age, position and club.
  potential    Ridge regression: his role score two seasons ahead, same inputs.

Both regressions are trained on players who went on to play 900+ minutes in
the season they predict, so they answer "how good will he be if he plays
regularly". Loan destinations come from the Team Fit model.
"""

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from teamfit.development import next_season, player_seasons
from teamfit.teamfit import ROLE_METRICS, ROLE_NAMES, club_stints

ROLES = sorted(ROLE_METRICS)
AGES = np.arange(16, 41)

MIN_MINUTES = 450  # a season below this is too small to judge on its own
REGULAR_MINUTES = 900  # predicted seasons must have this many minutes
YOUNG_GAIN = 0.2  # "young" = still expected to gain this much before his peak
DECLINE_RATE = -0.03  # "declining" = expected yearly change at or below this
TEST_FROM_SEASON = "2021-22"  # evaluation: train before this, test from it

# Decision thresholds (role-score points; 0 = an average player in the role).
LOW_MINUTES_SHARE = 0.40  # under 40% of the club's league minutes
BLOCK_MARGIN = 0.40  # a regular in his role is this much better than his next-season prediction
SELL_GAP = 0.50  # "first-team level" = the squad's typical regular minus this

FEATURES = (["age", "age_sq", "role_score", "prev_score", "has_prev", "trend",
             "minutes_k", "prev_minutes_k", "own_strength", "age_change", "gain_left"]
            + ["role_" + r for r in ROLES])


def previous_season(season):
    start = int(season[:4]) - 1
    return "%d-%02d" % (start, (start + 1) % 100)


def new_regressor():
    return make_pipeline(StandardScaler(), Ridge(alpha=1.0))


# ---------------------------------------------------------------- age curves

def learn_age_curves(seasons):
    """Per role: expected yearly change in role score at each age for an
    average player, from consecutive seasons with 900+ minutes in both.
    The current score is a control, so regression to the mean is not
    mistaken for ageing."""
    nxt = seasons[["understat_player_id", "season", "role_score", "minutes_total"]].rename(
        columns={"season": "next_season", "role_score": "next_score", "minutes_total": "next_minutes"})
    pairs = seasons.assign(next_season=seasons["season"].map(next_season)).merge(
        nxt, on=["understat_player_id", "next_season"])
    pairs = pairs[(pairs["minutes_total"] >= REGULAR_MINUTES) & (pairs["next_minutes"] >= REGULAR_MINUTES)]
    curves = {}
    for role, g in pairs.groupby("role"):
        age = g["age_on_sep_1"]
        fit = LinearRegression().fit(np.c_[age, age ** 2, g["role_score"]], g["next_score"] - g["role_score"])
        change = fit.predict(np.c_[AGES, AGES ** 2, np.zeros(len(AGES))])
        peak = int(AGES[np.argmax(change <= 0)]) if (change <= 0).any() else int(AGES[-1])
        gain_left = np.array([change[(AGES >= a) & (AGES < peak)].sum() for a in AGES])
        young = [a for a, g_ in zip(AGES, gain_left) if g_ >= YOUNG_GAIN]
        declining = AGES[(change <= DECLINE_RATE) & (AGES >= peak)]
        curves[role] = {
            "change": dict(zip(AGES.tolist(), change)),
            "gain_left": dict(zip(AGES.tolist(), gain_left)),
            "young_until": int(max(young)) if young else peak - 4,
            "peak": peak,
            # Some roles barely decline in the data; treat 3 years past the peak as declining.
            "declining_from": int(declining.min()) if len(declining) else peak + 3,
            "n": len(g),
        }
    return curves


def stage(curves, role, age):
    """young / prime / declining for a player of this role and age (whole years)."""
    c = curves[role]
    if age <= c["young_until"]:
        return "young"
    if age >= c["declining_from"]:
        return "declining"
    return "prime"


# ---------------------------------------------------------------- tables

def history_table(seasons, curves):
    """Each player-season with his previous season and his next two."""
    keep = ["understat_player_id", "season", "role_score", "minutes_total"]
    prev = seasons[keep].rename(columns={"season": "prev_season", "role_score": "prev_score",
                                         "minutes_total": "prev_minutes"})
    nxt = seasons[keep].rename(columns={"season": "next_season", "role_score": "next_score",
                                        "minutes_total": "next_minutes"})
    nxt2 = seasons[keep].rename(columns={"season": "season_2", "role_score": "score_2",
                                         "minutes_total": "minutes_2"})
    t = seasons.assign(prev_season=seasons["season"].map(previous_season),
                       next_season=seasons["season"].map(next_season))
    t["season_2"] = t["next_season"].map(next_season)
    t = (t.merge(prev, on=["understat_player_id", "prev_season"], how="left")
         .merge(nxt, on=["understat_player_id", "next_season"], how="left")
         .merge(nxt2, on=["understat_player_id", "season_2"], how="left"))
    ages = t["age_on_sep_1"].fillna(25).astype(int).clip(AGES[0], AGES[-1])
    t["age_change"] = [curves[r]["change"][a] for r, a in zip(t["role"], ages)]
    t["gain_left"] = [curves[r]["gain_left"][a] for r, a in zip(t["role"], ages)]
    return t


def score_used(t):
    """This season's role score, blended with last season's (weighted by
    minutes) when this season has under 900 minutes, so a small sample
    counts for less."""
    has_prev = t["prev_score"].notna() & (t["prev_minutes"] >= MIN_MINUTES)
    small = has_prev & (t["minutes_total"] < REGULAR_MINUTES)
    m, pm = t["minutes_total"], t["prev_minutes"]
    blended = (t["role_score"] * m + t["prev_score"] * pm) / (m + pm)
    return t["role_score"].where(~small, blended)


def features(t):
    X = pd.DataFrame(index=t.index)
    X["age"] = t["age_on_sep_1"]
    X["age_sq"] = X["age"] ** 2
    # A previous season counts only if it has enough minutes to be judged.
    has_prev = t["prev_score"].notna() & (t["prev_minutes"] >= MIN_MINUTES)
    X["role_score"] = score_used(t)
    X["has_prev"] = has_prev.astype(int)
    X["prev_score"] = t["prev_score"].where(has_prev, X["role_score"])
    X["trend"] = X["role_score"] - X["prev_score"]
    X["minutes_k"] = t["minutes_total"] / 1000
    X["prev_minutes_k"] = t["prev_minutes"].fillna(0) / 1000
    X["own_strength"] = t["own_strength_z"].fillna(0)
    X["age_change"] = t["age_change"]
    X["gain_left"] = t["gain_left"]
    for r in ROLES:
        X["role_" + r] = (t["role"] == r).astype(int)
    return X[FEATURES]


# ---------------------------------------------------------------- model

class KSLModel:
    def __init__(self, players, teams, train_before=None):
        self.players = players
        self.teams = teams
        seasons = player_seasons(players, teams)
        seasons = seasons[seasons["role"].isin(ROLES) & seasons["role_score"].notna()
                          & seasons["age_on_sep_1"].notna()]
        self.seasons = seasons
        train_seasons = seasons if train_before is None else seasons[seasons["season"] < train_before]
        self.curves = learn_age_curves(train_seasons)
        self.table = history_table(seasons, self.curves)
        base = self.table[self.table["minutes_total"] >= MIN_MINUTES]
        if train_before is not None:
            base = base[base["season"] < train_before]
        n1 = base[(base["next_minutes"] >= REGULAR_MINUTES) & base["next_score"].notna()]
        if train_before is not None:
            n1 = n1[n1["next_season"] < train_before]
        n2 = base[(base["minutes_2"] >= REGULAR_MINUTES) & base["score_2"].notna()]
        if train_before is not None:
            n2 = n2[n2["season_2"] < train_before]
        self.next_model = new_regressor().fit(features(n1), n1["next_score"])
        self.potential_model = new_regressor().fit(features(n2), n2["score_2"])
        self.n_train = (len(n1), len(n2))

    def predict(self, rows):
        X = features(rows)
        return self.next_model.predict(X), self.potential_model.predict(X)

    # -- a club's squad

    def squad(self, club, season):
        """Everyone who played league minutes for `club` in `season`, with
        their share of the club's minutes and their predictions."""
        team = self.teams[(self.teams["season"] == season) & (self.teams["team"] == club)]
        if team.empty:
            raise ValueError("No club %r in %s" % (club, season))
        team = team.iloc[0]
        stints = club_stints(self.players[self.players["season"] == season])
        stints = stints[(stints["team"] == club) & (stints["club_minutes"] > 0)]
        stints = stints.groupby("understat_player_id", as_index=False).agg(
            club_minutes=("club_minutes", "sum"), tm_sub_position=("tm_sub_position", "last"))
        rows = self.table[self.table["season"] == season].merge(
            stints[["understat_player_id", "club_minutes"]], on="understat_player_id", how="right")
        names = self.players[self.players["season"] == season].drop_duplicates("understat_player_id")
        listed = ("player", "tm_sub_position", "market_value_start_eur", "market_value_end_eur")
        rows = rows.drop(columns=[c for c in listed if c in rows]).merge(
            names[["understat_player_id", "player", "tm_sub_position", "age_on_sep_1",
                   "market_value_start_eur", "market_value_end_eur"]].rename(
                columns={"age_on_sep_1": "age_listed"}),
            on="understat_player_id", how="left")
        rows["share"] = rows["club_minutes"] / (team["matches"] * 90)
        scored = rows["role"].isin(ROLES) & rows["role_score"].notna() & rows["age_on_sep_1"].notna()
        rows["next_pred"], rows["potential"], rows["score"] = np.nan, np.nan, np.nan
        if scored.any():
            rows.loc[scored, "score"] = score_used(rows[scored])
            rows.loc[scored, "next_pred"], rows.loc[scored, "potential"] = self.predict(rows[scored])
        return team, rows

    def recommend(self, club, season, loan_clubs=None):
        """Keep / Loan / Sell / No call for every player in the squad.
        loan_clubs(player_id, season) -> list of club names, for Loan calls."""
        team, rows = self.squad(club, season)
        # Compare predictions with predictions: current scores are not pulled
        # towards average the way predictions are, so at a dominant club a
        # current-score bar would put almost everyone below it.
        regulars = rows[(rows["club_minutes"] >= REGULAR_MINUTES) & rows["next_pred"].notna()]
        squad_level = regulars["next_pred"].median() if not regulars.empty else 0.0
        calls = []
        for _, r in rows.iterrows():
            call, reason, stage_, blocker = self._call(r, regulars, squad_level)
            destinations = ""
            if call == "LOAN" and loan_clubs is not None:
                clubs = loan_clubs(r["understat_player_id"], season)
                if clubs:
                    destinations = ", ".join(clubs)
                    reason += " Best loan fits: %s." % destinations
                else:
                    reason += " Team Fit found no suitable club where he would start."
            calls.append({"call": call, "stage": stage_, "reason": reason,
                          "blocked_by": blocker, "loan_to": destinations})
        out = pd.concat([rows.reset_index(drop=True), pd.DataFrame(calls)], axis=1)
        order = {"KEEP": 0, "LOAN": 1, "SELL": 2, "NO CALL": 3}
        out = out.sort_values(["call", "club_minutes"], key=lambda s: s.map(order) if s.name == "call" else -s)
        return team, squad_level, out.reset_index(drop=True)

    def _call(self, r, regulars, squad_level):
        if r["role"] not in ROLES or pd.isna(r["role_score"]) or pd.isna(r["age_on_sep_1"]):
            what = "goalkeepers" if r.get("tm_sub_position") == "Goalkeeper" else "players without a listed position"
            return "NO CALL", "Our data can't score %s." % what, None, None
        prev_ok = pd.notna(r["prev_minutes"]) and r["prev_minutes"] >= MIN_MINUTES
        if r["minutes_total"] < MIN_MINUTES and not prev_ok:
            return ("NO CALL", "Only %d league minutes this season and no full season before it: "
                    "too little evidence to judge." % r["minutes_total"], None, None)

        age, role = int(r["age_on_sep_1"]), r["role"]
        st = stage(self.curves, role, age)
        role_name = ROLE_NAMES[role]
        minutes = "%d%% of the club's minutes" % round(100 * r["share"])
        first_team = squad_level - SELL_GAP
        others = regulars[(regulars["role"] == role)
                          & (regulars["understat_player_id"] != r["understat_player_id"])]
        best = others.sort_values("next_pred").iloc[-1] if not others.empty else None
        blocked = best is not None and best["next_pred"] - r["next_pred"] >= BLOCK_MARGIN
        low_minutes = r["share"] < LOW_MINUTES_SHARE
        trend_down = prev_ok and r["role_score"] < r["prev_score"]

        if st == "young" and low_minutes:
            if r["potential"] < first_team:
                return ("SELL", "%d-year-old %s with %s, predicted to reach only %+.2f in two seasons, "
                        "below this squad's first-team level (%+.2f)." % (age, role_name, minutes,
                                                                         r["potential"], first_team), st, None)
            if blocked:
                return ("LOAN", "%d-year-old %s predicted to reach %+.2f in two seasons (first-team level %+.2f), "
                        "but has %s behind %s (predicted %+.2f)." % (age, role_name, r["potential"], first_team,
                                                                    minutes, best["player"], best["next_pred"]),
                        st, best["player"])
            return ("KEEP", "%d-year-old %s with %s, but no clearly better player in his role and predicted to "
                    "reach %+.2f in two seasons." % (age, role_name, minutes, r["potential"]), st, None)
        if st == "young":
            return ("KEEP", "%d-year-old %s already playing %s; predicted %+.2f in two seasons."
                    % (age, role_name, minutes, r["potential"]), st, None)
        if r["next_pred"] < first_team and (trend_down or st == "declining" or low_minutes):
            why = ("at a declining age for a %s" % role_name if st == "declining"
                   else "down from %+.2f last season" % r["prev_score"] if trend_down
                   else "only %s" % minutes)
            return ("SELL", "Predicted %+.2f next season, below this squad's first-team level (%+.2f); %s."
                    % (r["next_pred"], first_team, why), st, None)
        return ("KEEP", "%s %s (%d) predicted %+.2f next season, at this squad's level (first-team level %+.2f)."
                % ("Prime-age" if st == "prime" else "Experienced", role_name, age, r["next_pred"], first_team),
                st, None)

    # -- evaluation

    def evaluate_predictions(self):
        """Accuracy on later seasons for both regressions, trained only on earlier ones."""
        old = KSLModel(self.players, self.teams, train_before=TEST_FROM_SEASON)
        t = self.table[(self.table["season"] >= TEST_FROM_SEASON) & (self.table["minutes_total"] >= MIN_MINUTES)]
        rows = []
        for name, target, mins, model in [("next season", "next_score", "next_minutes", old.next_model),
                                          ("two seasons", "score_2", "minutes_2", old.potential_model)]:
            for label, mask in [("all players", t[target].notna() & (t[mins] >= REGULAR_MINUTES)),
                                ("young, under 40% minutes", t[target].notna() & (t[mins] >= REGULAR_MINUTES)
                                 & (t["minutes_total"] < LOW_MINUTES_SHARE * 38 * 90)
                                 & (t["age_on_sep_1"] <= 23))]:
                g = t[mask]
                if len(g) < 20:
                    continue
                pred = model.predict(features(g))
                rows.append({"predicts": name, "players": label, "n": len(g),
                             "MAE model": mean_absolute_error(g[target], pred),
                             "MAE same as now": mean_absolute_error(g[target], g["role_score"]),
                             "R2 model": r2_score(g[target], pred),
                             "R2 same as now": r2_score(g[target], g["role_score"])})
        return pd.DataFrame(rows), old

    def evaluate_calls(self, seasons=("2021-22", "2022-23")):
        """Make the calls for every club in past seasons with a model trained
        only on earlier seasons, then check what happened next season.

        Returns (one row per call with its outcome, the loan test table)."""
        old = KSLModel(self.players, self.teams, train_before=min(seasons))
        nxt = self.table[["understat_player_id", "season", "next_score", "next_minutes"]]
        made = []
        for season in seasons:
            for club in self.teams.loc[self.teams["season"] == season, "team"]:
                _, level, calls = old.recommend(club, season)
                made.append(calls.assign(club=club, first_team=level - SELL_GAP))
        calls = pd.concat(made, ignore_index=True)
        calls = calls.drop(columns=["next_score", "next_minutes"]).merge(
            nxt, on=["understat_player_id", "season"], how="left")
        calls["regular_next"] = calls["next_minutes"] >= REGULAR_MINUTES
        calls["left_big_five"] = calls["next_minutes"].isna()
        calls["first_team_next"] = calls["regular_next"] & (calls["next_score"] >= calls["first_team"])
        calls["change"] = calls["next_score"] - calls["score"]

        # The loan test: young, blocked players with first-team potential (the
        # Loan profile). Did those who went on to play regularly the next
        # season improve more than those who did not?
        profile = calls[calls["call"] == "LOAN"]
        loan = (profile.assign(played=np.where(profile["regular_next"], "played 900+ min next season",
                                                np.where(profile["left_big_five"], "left the Big Five",
                                                         "stayed under 900 min")))
                .groupby("played").agg(players=("player", "size"),
                                       avg_change=("change", "mean"),
                                       reached_first_team=("first_team_next", "mean")))
        return calls, loan
