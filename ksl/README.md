# Keep, Loan, Sell

Gives every player in a club's squad a recommendation (**Keep**, **Loan**, **Sell** or **No call**) and one sentence explaining it. Machine learning predicts each player's future; football logic turns the predictions into the call.

```bash
python3 -m ksl --club Arsenal                        # latest season, with Team Fit loan destinations
python3 -m ksl --all-clubs                           # refresh ksl/recommendations.csv for the app
python3 -m ksl --club Chelsea --season 2024-25 --csv chelsea.csv
python3 -m ksl --club Brighton --no-loan-clubs       # skip loan destinations (faster)
python3 -m ksl --evaluate                            # backtest the predictions and the calls
```

It uses `players/players_allYears.csv`, `teams/teams_allYears.csv` and the Team Fit package (role scores, club lookups and loan destinations). Needs pandas, NumPy and scikit-learn.

## The machine learning

| Piece | What it learns | Used for |
|---|---|---|
| **Age curves**, one per position | How much a regular's role score changes from one season to the next at each age, holding his current score fixed (so regression to the mean isn't mistaken for ageing). Learned from about 10,900 pairs of consecutive 900+ minute seasons. | When a player is **young**, at his **peak** or **declining**, without fixed ages |
| **Next-season score** (ridge regression) | His role score next season, from his last two seasons (scores, minutes, trend), age, the age curve for his position, position and club strength. Trained on about 12,100 player-seasons. | Keep vs Sell; who is blocked |
| **Two-season potential** (ridge regression) | The same inputs, predicting his role score two seasons ahead. Trained on about 9,200 player-seasons. | Whether a young player can reach first-team level |
| **Team Fit** (existing) | Clubs where he would be an upgrade, ranked by projected score | Loan destinations |

**Learned age stages.** "Young" means he is still expected to gain 0.2+ role-score points before his peak:

| Position | Young until | Stops improving | Declining from |
|---|---|---|---|
| Winger | 22 | 27 | 29 |
| Full-back | 22 | 28 | 30 |
| Defensive midfielder | 22 | 28 | 32 |
| Central midfielder | 22 | 30 | 33* |
| Attacking midfielder | 24 | 30 | 32 |
| Striker | 23 | 30 | 33 |
| Centre-back | 24 | 29 | 31 |

\*Central midfielders barely decline in the data, so 3 years past the peak is treated as declining.

**Small samples.** A season with under 900 minutes is blended with the previous season's score, weighted by minutes, so a small sample counts for less. A player with under 450 minutes this season and no 450+ minute season before it gets **No call**.

Both regressions are trained on players who went on to play 900+ minutes in the season they predict. They answer "how good will he be if he plays regularly?".

## The calls

All comparisons use **predicted** scores. Predictions are pulled towards average and current scores are not, so mixing the two made almost everyone at a dominant club look below its level. In the first version Bayern got 8 Sell calls, including Musiala. Now it gets 1.

- **Squad level:** the median predicted next-season score of the club's regulars (900+ minutes). **First-team level** is the squad level minus 0.5.
- **Blocked:** a regular in his position is predicted at least 0.4 higher than him.
- **Few minutes:** under 40% of the club's league minutes.

| Call | When |
|---|---|
| **Loan** | Young, few minutes, predicted to reach first-team level within two seasons, and blocked. Team Fit suggests the 3 best destinations: clubs where he would be an upgrade, best projected score first, leaving out **stronger clubs in his own league** (a club doesn't loan a young player to a stronger domestic rival) and clubs abroad more than **0.5 stronger** than his own (club strength z-score; a much stronger club rarely takes a loanee as a starter). The limit is `LOAN_STRENGTH_MARGIN` in `__main__.py`. |
| **Keep** (young) | Young and either already playing 40%+ of minutes, or few minutes but not blocked and predicted to reach first-team level. |
| **Sell** (young) | Young, few minutes, and predicted to stay below this club's first-team level after two seasons. |
| **Sell** | Not young, predicted below first-team level next season, and falling from last season, at a declining age, or playing few minutes. |
| **Keep** | Everyone else: prime-age or experienced players predicted at the squad's level. |
| **No call** | Goalkeepers and players without a position (no data to score them), or too few minutes to judge. |

The thresholds (0.5, 0.4, 40%) are constants at the top of `model.py`.

Market value is shown for context but does not affect the call.

## Evaluation (`--evaluate`)

**Predictions**, trained on seasons before 2021-22 and tested from 2021-22 on. Compared with assuming he repeats this season:

| Predicts | Players | R², model | R², "same as now" |
|---|---|---|---|
| Next season | All | 0.478 | 0.313 |
| Next season | Young, under 40% minutes | 0.145 | -0.236 |
| Two seasons | All | 0.387 | 0.158 |
| Two seasons | Young, under 40% minutes | 0.140 | -0.257 |

For young players with few minutes, "same as now" is worse than guessing the average. The model is better, but these are still the hardest players to predict.

**Calls.** The calls were made for every Big Five squad in 2021-22 and 2022-23 by a model trained only on earlier seasons, then checked against what happened the next season:

| Call | Players | Played 900+ min | Reached first-team level | Left the Big Five |
|---|---|---|---|---|
| Keep | 3,760 | 58% | 46% | 23% |
| Loan | 150 | 42% | 27% | 25% |
| Sell | 438 | 40% | 18% | 30% |

Sell picks out players who mostly don't reach the club's level the next season. Keep players do so 2.5 times as often.

**The loan test.** Players with the Loan profile were split by what they did next season. Those who played 900+ minutes changed by +0.11 role-score points, and those who stayed under 900 minutes by +0.13. **Within one season, getting minutes didn't raise their per-90 role score.** The benefit of a loan may take longer than one season to show, may appear in things the role score doesn't measure (decision-making, physical development), or the players who got minutes differed in other ways. The data doesn't support a one-season improvement claim, so present the Loan call as "he needs minutes and could reach this level", not "a loan will make him better".

## Limits

- **No contract, wage, injury or club-plan data.** These are recommendations for scouts, not decisions.
- **Squads are "who played league minutes for the club this season".** Players already out on loan appear at their loan club, not their parent club.
- **Defenders are judged on build-up only** (the role score has no tackling or aerial data), and **goalkeepers can't be scored**.
- **Age curves come from players who kept playing regularly.** Players who declined fast and dropped out of the Big Five are missing, so decline may be understated.
- **"Left the Big Five" includes relegations, moves abroad and retirements.** The data can't tell them apart.
