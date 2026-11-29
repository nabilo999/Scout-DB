import { draxlerAttributePreview } from "./attributePercentilePreview.js";

// Demo report with a labeled sample for attribute percentiles.
export const demoPlayer = {
  name: "Julian Draxler",
  club: "Wanderers",
  // Future team API fields; no remote badge is loaded in this prototype.
  clubBadgeUrl: null,
  clubColor: "#ed1526",
  clubTextColor: "#ffffff",
  position: "LM",
  age: 25,
  value: "£27,500,000",
  fitness: "Fit",
  development: "Improving",
  snapshot: [
    ["Appearances", "32", "Minutes", "2,483"],
    ["Goals", "8", "Assists", "11"],
    ["Key Passes", "67", "Chances Created", "78"],
    ["Shots on Target", "25", "Shots", "32"],
    ["Passes Completed", "1,842", "Pass Accuracy", "89%"],
  ],
  ...draxlerAttributePreview,
  history: [
    { season: "19–20", rating: 78 },
    { season: "21–22", rating: 83 },
    { season: "22–23", rating: 86 },
  ],
  projections: [
    ["Projected Appearances", "34"],
    ["Projected Minutes", "2,621"],
    ["Projected Goals", "10"],
    ["Projected Assists", "14"],
    ["Projected Key Passes", "76"],
    ["Projected Chances Created", "86"],
    ["Projected Shots", "40"],
    ["Projected Percentile Rank", "88th"],
  ],
  similar: [
    {
      name: "Kai Havertz",
      club: "ARS",
      season: "22–23",
      score: "92%",
      color: "#c82028",
    },
    {
      name: "Christopher Nkunku",
      club: "CHE",
      season: "17–18",
      score: "89%",
      color: "#17469e",
    },
    {
      name: "James Maddison",
      club: "TOT",
      season: "20–21",
      score: "88%",
      color: "#182443",
    },
    {
      name: "Florian Wirtz",
      club: "B04",
      season: "23–24",
      score: "87%",
      color: "#bc242b",
    },
    {
      name: "Dani Olmo",
      club: "RBL",
      season: "18–19",
      score: "85%",
      color: "#d62740",
    },
  ],
};
