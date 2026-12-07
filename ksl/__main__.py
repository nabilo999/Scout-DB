"""Keep, Loan, Sell: a recommendation for every player in a club's squad.

    python3 -m ksl --club Arsenal
    python3 -m ksl --club Chelsea --season 2024-25 --csv chelsea_ksl.csv
    python3 -m ksl --club Brighton --no-loan-clubs     # skip Team Fit loan destinations (faster)
    python3 -m ksl --evaluate                          # backtest the predictions and the calls
"""

import argparse
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile

import pandas as pd

from teamfit import teamfit
from teamfit.development import DevelopmentModel

from .model import KSLModel, MIN_MINUTES, SELL_GAP

LOAN_CLUBS = 3
# A loan club abroad may be at most this much stronger than his own club
# (club strength is a z-score of xG share: 0 = average Big Five club).
LOAN_STRENGTH_MARGIN = 0.5


def find_club(teams, name, season):
    clubs = teams[teams["season"] == season]
    keys = clubs["team"].map(teamfit.normalise)
    query = teamfit.normalise(name or "")
    if not query:
        raise ValueError("Give a club name (it can't be blank)")
    hits = clubs[keys == query]
    if hits.empty:
        hits = clubs[keys.str.contains(query, regex=False)]
    if hits.empty:
        raise ValueError("No club matches %r in %s" % (name, season))
    if len(hits) > 1:
        raise ValueError("Several clubs match %r, be more specific:\n%s"
                         % (name, "\n".join("  " + t for t in hits["team"])))
    return hits.iloc[0]["team"]


def loan_finder(players, teams, model, club, dev=None):
    """Team Fit's best destinations for a player: clubs where he would be an
    upgrade, best projected score first. Stronger clubs in his own league are
    left out (a club doesn't loan a young player to a stronger domestic
    rival), and clubs abroad may be at most LOAN_STRENGTH_MARGIN stronger
    than his own (a much stronger club rarely takes a loanee as a starter).
    A season under 450 minutes is replaced by his previous one, as in the
    Keep/Loan/Sell model."""
    def find(player_id, season):
        nonlocal dev
        if dev is None:
            dev = DevelopmentModel.cached(players, teams)
        row = model.table[(model.table["understat_player_id"] == player_id) & (model.table["season"] == season)]
        basis = season
        if not row.empty and row.iloc[0]["minutes_total"] < MIN_MINUTES:
            basis = row.iloc[0]["prev_season"]
        try:
            ranking = dev.club_ranking(player_id, basis, target_season=season)
        except ValueError:
            return []
        clubs = teams[teams["season"] == season].set_index("team")
        own = clubs.loc[club]
        strength = ranking["team"].map(clubs["strength_z"])
        same_league = ranking["league"] == own["league"]
        too_strong = ((same_league & (strength >= own["strength_z"]))
                      | (~same_league & (strength > own["strength_z"] + LOAN_STRENGTH_MARGIN)))
        ranking = ranking[ranking["upgrade"] & ~too_strong & (ranking["team"] != club)]
        return ranking["team"].head(LOAN_CLUBS).tolist()

    return find


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python3 -m ksl", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--club", help="club whose squad to assess")
    mode.add_argument("--all-clubs", action="store_true", help="export every squad to a standalone CSV")
    mode.add_argument("--evaluate", action="store_true", help="backtest the predictions and the calls")
    parser.add_argument("--season", help="season of the squad (default: latest)")
    parser.add_argument("--no-loan-clubs", action="store_true", help="don't look up loan destinations")
    parser.add_argument("--csv", help="write the full table to this file")
    args = parser.parse_args(argv)

    players, teams = teamfit.load_players(), teamfit.load_teams()
    model = KSLModel(players, teams)
    try:
        if args.evaluate:
            return evaluate(model)
        season = args.season or teams["season"].max()
        if args.all_clubs:
            export_squads(model, season, args)
            return 0
        club = find_club(teams, args.club, season)
        loans = None if args.no_loan_clubs else loan_finder(players, teams, model, club)
        return show(model, club, season, loans, args)
    except ValueError as err:
        print(err, file=sys.stderr)
        return 1


def export_squads(model, season, args):
    clubs = sorted(model.teams.loc[model.teams["season"] == season, "team"].unique())
    if not clubs:
        raise ValueError("No clubs found for %s" % season)
    dev = None if args.no_loan_clubs else DevelopmentModel.cached(model.players, model.teams)
    squads = []
    for index, club in enumerate(clubs, 1):
        loans = loan_finder(model.players, model.teams, model, club, dev) if dev is not None else None
        team, level, calls = model.recommend(club, season, loan_clubs=loans)
        squad = calls.assign(season=season, club=club, league=team["league"], squad_level=level,
                             age=calls["age_on_sep_1"].fillna(calls["age_listed"]).floordiv(1).astype("Int64"))
        squads.append(squad[["season", "league", "club", "understat_player_id", "player", "age",
                             "tm_sub_position", "club_minutes", "share", "score", "next_pred",
                             "potential", "squad_level", "stage", "call", "reason", "blocked_by", "loan_to"]])
        print("%d/%d %s: %d players" % (index, len(clubs), club, len(squad)), flush=True)
    result = pd.concat(squads, ignore_index=True)
    target = Path(args.csv) if args.csv else Path(__file__).with_name("recommendations.csv")
    with NamedTemporaryFile(dir=target.parent, delete=False) as temp:
        staged = Path(temp.name)
    try:
        result.to_csv(staged, index=False, encoding="utf-8")
        staged.replace(target)
    finally:
        staged.unlink(missing_ok=True)
    print("Wrote %d recommendations to %s" % (len(result), target))


def show(model, club, season, loans, args):
    team, level, calls = model.recommend(club, season, loan_clubs=loans)
    print("%s (%s, %s) | squad level %+.2f (median predicted score of its regulars) | first-team level %+.2f"
          % (club, team["league"], season, level, level - SELL_GAP))
    print("score = role score this season (blended with last season if under 900 min) | next = predicted next "
          "season | 2-season = predicted in two seasons | 0 = an average player in his position\n")
    table = pd.DataFrame({
        "call": calls["call"],
        "player": calls["player"],
        "age": calls["age_on_sep_1"].fillna(calls["age_listed"]).astype(float).floordiv(1).astype("Int64"),
        "pos": calls["role"].fillna("-"),
        "stage": calls["stage"].fillna("-"),
        "min": calls["club_minutes"].astype(float).round().astype("Int64"),
        "share": (100 * calls["share"].astype(float)).round().astype("Int64").astype(str) + "%",
        "score": calls["score"].round(2),
        "next": calls["next_pred"].round(2),
        "2-season": calls["potential"].round(2),
        "value": (calls["market_value_end_eur"] / 1e6).round(1).map(lambda v: "" if pd.isna(v) else "€%gm" % v),
        "reason": calls["reason"],
    })
    with pd.option_context("display.max_colwidth", 200, "display.width", 300):
        for call in ["KEEP", "LOAN", "SELL", "NO CALL"]:
            part = table[table["call"] == call]
            if not part.empty:
                print("%s (%d)" % (call, len(part)))
                print(part.drop(columns="call").to_string(index=False))
                print()
    if args.csv:
        calls.to_csv(args.csv, index=False)
        print("Wrote %s" % args.csv)
    return 0


def evaluate(model):
    pred, _ = model.evaluate_predictions()
    print("Predictions, trained on seasons before 2021-22 and tested from 2021-22 on.")
    print("MAE = average error in role-score points (lower is better); R2 = share of variation explained.\n")
    print(pred.round(3).to_string(index=False))

    calls, loan = model.evaluate_calls()
    judged = calls[calls["call"] != "NO CALL"]
    print("\nCalls for every Big Five squad in 2021-22 and 2022-23 (same early-trained model), "
          "and what happened the next season:\n")
    summary = judged.groupby("call").agg(
        players=("player", "size"),
        regular_next=("regular_next", "mean"),
        first_team_next=("first_team_next", "mean"),
        left_big_five=("left_big_five", "mean"))
    print((summary * [1, 100, 100, 100]).round(1).rename(columns={
        "regular_next": "% played 900+ min",
        "first_team_next": "% at first-team level",
        "left_big_five": "% left Big Five"}).to_string())
    print("\nLoan test: players with the Loan profile, by what they did next season:\n")
    print(loan.round(3).to_string())
    print("\nAge stages learned per position (expected yearly change for an average regular):\n")
    curves = pd.DataFrame({r: {"young until": c["young_until"], "stops improving": c["peak"],
                                "declining from": c["declining_from"], "seasons learned from": c["n"]}
                           for r, c in model.curves.items()}).T
    print(curves.to_string())
    return 0


if __name__ == "__main__":
    sys.exit(main())
