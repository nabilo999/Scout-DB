# Keep, Loan, Sell

The idea is to pick a club, pull its squad for the latest season, and give each player a call: **Keep**, **Loan**, or **Sell**. I’d keep it simple. The three things that would really matter are age, actual league minutes, and how well the player has been performing, other metrics could matter too up to you.

A young player who’s already playing regularly is probably a **Keep**. A promising player the same age who barely gets on the pitch might be a **Loan**. An established player getting fewer chances and consistently scoring poorly could be a **Sell**. If someone has barely played, we should give their score less weight. (transfer value coud also be a factor)

The [2025–26 attributes table](Attribute%20Dataset/report_attributes_32_percentiles_2025-26.csv) has the club, `sofascore_minutes`, and individual attribute percentiles. For a performance score, one option is to average a few available percentiles that matter for the player’s position. That gives us our own score. Sofascore’s average match rating isn’t in this table. Age is in the [season player table](players/players_2025-26.csv) as `age_on_sep_1`, matched by `understat_player_id` where available.

Simple cutoffs or a small weighted score could both work. The exact method is open
