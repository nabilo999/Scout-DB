# Development Focus

The idea is to open a player’s report and click a button "improvements" that would show areas where they could improve and grow in percentile. I’d compare players in the same position, ideally in the same league, who have a higher overall rating on the player card. Then we can look at which attributes actually separate that group from our player.

Say our midfielder is around the 40th percentile for long passing. The higher-rated midfielders are similar to him in most areas, but their typical long-passing score is around the 70th percentile. That gives us something specific to say on the card: **“Focus on long passing. It’s the biggest gap between you and the higher-rated midfielders in your league.”**

One way to do it is to take the median for each attribute in that group and compare it with the player’s own percentile. The [2025–26 attributes table](Attribute%20Dataset/report_attributes_32_percentiles_2025-26.csv) already has fields like `long_passing_score_percentile`. We could highlight the biggest gap or the top two, using only attributes with enough data. The comparison method is open. The point is to give a reason for the suggestion that a scout can see in the numbers.
