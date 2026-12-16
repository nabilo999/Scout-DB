# Season data dictionary

[Back to ScoutDB](../README.md)

The [player](../players/) and [club](../teams/) files cover 2014–15 through 2025–26. Replace `<season>` with a season label such as `2025-26`.

## `players/players_<season>.csv` (43 columns)

One row per player per league per season. Understat columns first, then Transfermarkt (`tm_` and biometric columns), then merge diagnostics.

| Column | Source | Meaning |
| --- | --- | --- |
| `understat_player_id` | Understat | Understat player id. Stable across seasons and clubs. |
| `player` | Understat | Player name as Understat spells it. |
| `league` | Understat | `EPL`, `ESP`, `GER`, `ITA` or `FRA`. |
| `season` | Understat | Season label, e.g. `2024-25`. |
| `team` | Understat | Club; two clubs comma-separated if the player moved within the league mid-season. |
| `position_understat` | Understat | Every position the player was used in this season: `GK`, `D` (defender), `M` (midfielder), `F` (forward), `S` (appeared as substitute). E.g. `F M S`. |
| `games` | Understat | League appearances. |
| `minutes` | Understat | League minutes played (includes added time). |
| `goals` | Understat | League goals, penalties included. |
| `non_penalty_goals` | Understat | Goals excluding penalties. |
| `assists` | Understat | Assists. |
| `shots` | Understat | Shots attempted. |
| `key_passes` | Understat | Passes that led directly to a shot. |
| `xg` | Understat | Expected goals: summed probability that the player's shots become goals. |
| `npxg` | Understat | Expected goals excluding penalties. |
| `xa` | Understat | Expected assists: xG of the shots the player's passes created. |
| `xg_chain` | Understat | Total xG of every possession that ended in a shot and that the player was involved in. Measures overall attacking involvement. |
| `xg_buildup` | Understat | `xg_chain` excluding the possessions where the player took the shot or made the key pass. Measures build-up involvement; useful for deep midfielders and defenders. |
| `yellow_cards` | Understat | Yellow cards. |
| `red_cards` | Understat | Red cards. |
| `tm_player_id` | Transfermarkt | Transfermarkt player id. Stable; joins to `player_league_history.csv` and the raw Transfermarkt tables. Blank if unlinked. |
| `tm_name` | Transfermarkt | Player name as Transfermarkt spells it. |
| `date_of_birth` | Transfermarkt | Full date of birth (`YYYY-MM-DD`). |
| `age_on_sep_1` | Derived | Age in years on 1 September of the season's first year, to two decimals. |
| `height_cm` | Transfermarkt | Height in centimetres (current listing, not per season). |
| `foot` | Transfermarkt | Preferred foot: `right`, `left` or `both`. |
| `tm_position` | Transfermarkt | Broad position: `Goalkeeper`, `Defender`, `Midfield`, `Attack`. |
| `tm_sub_position` | Transfermarkt | Detailed position, e.g. `Centre-Back`, `Left-Back`, `Defensive Midfield`, `Right Winger`, `Centre-Forward`. |
| `citizenship` | Transfermarkt | Country of citizenship. |
| `country_of_birth` | Transfermarkt | Country of birth. |
| `tm_league_games` | Transfermarkt | League matches with at least one minute played, this league and season. Blank where Transfermarkt's appearance rows are missing. |
| `tm_league_minutes` | Transfermarkt | League minutes (each match capped at 90). |
| `tm_league_goals` | Transfermarkt | League goals; a cross-check on `goals`. |
| `tm_league_assists` | Transfermarkt | League assists by Transfermarkt's definition, which is looser than Understat's: equal in 86% of rows, higher in 12%. |
| `tm_club_ids` | Transfermarkt | Transfermarkt club id(s) the player played for in this league-season. |
| `tm_club_names` | Transfermarkt | The matching club names. |
| `tm_all_competition_minutes` | Transfermarkt | Minutes across every competition Transfermarkt tracks that season: league, domestic cups, Champions League, Europa League, Conference League and qualifiers. Workload context. |
| `market_value_start_eur` | Transfermarkt | Latest market value on or before 1 September of the season (euros). |
| `market_value_end_eur` | Transfermarkt | Latest market value on or before 1 July after the season (euros). |
| `match_score` | Merge | Combined name/minutes/goals score for the link (0–1). Blank for fallback links. |
| `match_name_similarity` | Merge | Name similarity between the two spellings (0–1). |
| `match_minutes_similarity` | Merge | 1 minus the relative minutes difference (0–1). |
| `match_method` | Merge | How the link was made: `same_club` (normal), `league_wide`, `understat_id_carryover`, `valuation_club_name` or `manual`. |

## `teams/teams_<season>.csv` (41 columns)

One row per club per season, built from Understat's per-match records. Ratios are recomputed from season totals, not averaged across matches.

| Column | Meaning |
| --- | --- |
| `league`, `season` | League code and season label. |
| `understat_team_id` | Understat club id. |
| `team` | Club name as Understat spells it (matches `team` in the player files). |
| `tm_club_id` | Transfermarkt club id. |
| `matches` | League matches played. |
| `wins`, `draws`, `losses`, `points` | Season record. |
| `goals_for`, `goals_against` | Goals scored and conceded. |
| `xg_for`, `xg_against` | Expected goals created and conceded. |
| `npxg_for`, `npxg_against` | The same without penalties. |
| `expected_points` | Points the team "should" have earned given its xG and xGA in each match. |
| `deep_completions_for` | Passes completed within an estimated 20 yards of the opponent's goal, excluding crosses. Measures territorial pressure. |
| `deep_completions_against` | Deep completions allowed. |
| `ppda_passes` | Passes the opponents made in their own build-up area (the numerator of PPDA). |
| `ppda_def_actions` | Defensive actions (tackles, interceptions, challenges, fouls) the team made in the opponents' half (the denominator). |
| `ppda` | **Passes allowed per defensive action**: `ppda_passes / ppda_def_actions`. Lower = more intense pressing. 2024-25 range: about 6.5 (Barcelona) to 17 (St. Pauli). |
| `ppda_allowed_passes`, `ppda_allowed_def_actions`, `ppda_allowed` | The same measured on opponents pressing this team. Low = this team gets pressed hard, often because it builds up from the back. |
| `*_per_match` | Points, goals, xG, npxG, deep completions and expected points divided by `matches`. |
| `xg_share` | `xg_for / (xg_for + xg_against)`: share of the chance quality in the team's matches. A dominance measure. |
| `deep_completion_share` | Share of deep completions in the team's matches. A territory measure. |
| `most_used_formation` | Formation Transfermarkt recorded most often, e.g. `4-2-3-1`, `3-4-3`. |
| `most_used_formation_share` | Share of matches played in that formation (0–1). |
| `managers` | Manager(s) during the season, in order, separated by `\|`. |
| `manager_count` | Number of managers that season. |
