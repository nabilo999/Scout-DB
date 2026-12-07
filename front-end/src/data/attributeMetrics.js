export const attributeGroups = [
  {
    title: "Shooting",
    rows: [
      ["Attack Position", "attack_position_score", "Finishing vs xG / 90", "finishing_vs_expected_per90"],
      ["Goals / 90", "goal_production_per90", "Shots / 90", "shot_volume_per90"],
      ["Shot Accuracy", "shooting_accuracy_pct", "Shot Conversion", "shot_conversion_pct"],
      ["Long Shot Conversion", "long_shot_conversion_pct", "Penalty Conversion", "penalty_conversion_pct"],
    ],
  },
  {
    title: "Chance Creation",
    rows: [
      ["Vision", "vision_score", "Expected Assists / 90", "expected_creation_per90"],
      ["Chances Created / 90", "chance_creation_per90", "Big Chances Created / 90", "big_chance_creation_per90"],
      ["Attack Involvement / 90", "attacking_involvement_per90", "Build-up / 90", "buildup_involvement_per90"],
      ["Final Third Passing / 90", "final_third_passing_per90", "Crossing", "crossing_score"],
    ],
  },
  {
    title: "Passing and Possession",
    rows: [
      ["Pass Accuracy", "passing_accuracy_pct", "Long Passing", "long_passing_score"],
      ["Long Ball Accuracy", "long_ball_accuracy_pct", "Cross Accuracy", "crossing_accuracy_pct"],
      ["Ball Control", "ball_control_score", "Dribbling", "dribbling_score"],
      ["Dribble Success", "dribble_success_pct", "Ground Duel Success", "ground_duel_success_pct"],
    ],
  },
  {
    title: "Defending",
    rows: [
      ["Tackling", "tackling_score", "Interceptions / 90", "interceptions_per90"],
      ["Aerial Ability", "aerial_ability_score", "Aerial Duel Success", "aerial_duel_success_pct"],
      ["Recoveries / 90", "ball_recoveries_per90", "High Regains / 90", "high_regains_per90"],
      ["Shot Blocks / 90", "shot_blocking_per90", "Clearances / 90", "clearances_per90"],
    ],
  },
];

const chartMetrics = [
  ["Attack Position", "attack_position_score"],
  ["Vision", "vision_score"],
  ["Pass Accuracy", "passing_accuracy_pct"],
  ["Ball Control", "ball_control_score"],
  ["Interceptions", "interceptions_per90"],
  ["Recoveries", "ball_recoveries_per90"],
];

export function buildAttributePreview(percentiles) {
  return {
    attributes: attributeGroups.map(({ title, rows }) => ({
      title,
      rows: rows.map(([left, leftMetric, right, rightMetric]) => [
        left, percentiles[leftMetric], right, percentiles[rightMetric],
      ]),
    })),
    distribution: chartMetrics.map(([, metric]) => percentiles[metric]),
    distributionLabels: chartMetrics.map(([label]) => label),
  };
}
