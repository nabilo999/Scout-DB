import { useEffect, useRef, useState } from "react";
import { attributeGroups } from "../data/attributeMetrics";
import "./ScoutInfoDialog.css";

const definitions = {
  attack_position_score: "How often the player gets into shooting positions and how good those chances are.",
  finishing_vs_expected_per90: "Non-penalty goals minus non-penalty expected goals, per 90 minutes. A positive raw value means the player outscored the chances they received.",
  goal_production_per90: "Non-penalty goals scored per 90 minutes in the attribute dataset.",
  shot_volume_per90: "How often the player takes a shot.",
  shooting_accuracy_pct: "Share of shots that are on target.",
  shot_conversion_pct: "Share of shots that become goals.",
  long_shot_conversion_pct: "Share of long-range attempts that become goals.",
  penalty_conversion_pct: "Share of penalties taken that are scored.",
  vision_score: "A measure of chance creation inferred from the passes a player makes and the chances those passes produce.",
  expected_creation_per90: "The expected goals value of shots created by the player’s passes, per 90 minutes.",
  chance_creation_per90: "Passes that lead directly to a teammate’s shot, per 90 minutes.",
  big_chance_creation_per90: "Clear scoring opportunities created for teammates, as classified by the data provider.",
  attacking_involvement_per90: "Expected goals from possessions the player took part in that ended in a shot.",
  buildup_involvement_per90: "Expected goals from those possessions where someone else made the final pass and took the shot.",
  final_third_passing_per90: "Passing activity in the attacking third per 90 minutes.",
  crossing_score: "How the player delivers crosses, taking account of their crossing activity and accuracy.",
  passing_accuracy_pct: "Share of attempted passes that reach a teammate.",
  long_passing_score: "How the player uses long passes, taking account of their long-ball activity and accuracy.",
  long_ball_accuracy_pct: "Share of attempted long balls that reach a teammate.",
  crossing_accuracy_pct: "Share of attempted crosses that find a teammate.",
  ball_control_score: "An estimate of how well the player retains the ball, based on recorded possession events.",
  dribbling_score: "How effectively the player takes on opponents, using recorded dribbles and their outcomes.",
  dribble_success_pct: "Share of attempted dribbles in which the player beats their opponent.",
  ground_duel_success_pct: "Share of contested duels on the ground that the player wins.",
  tackling_score: "A summary of the player’s recorded tackling activity.",
  interceptions_per90: "Opponent passes the player cuts out per 90 minutes.",
  aerial_ability_score: "How the player competes for balls in the air, using their aerial duel record.",
  aerial_duel_success_pct: "Share of aerial duels that the player wins.",
  ball_recoveries_per90: "Times the player regains a loose ball for their team per 90 minutes.",
  high_regains_per90: "Times the player wins possession back high up the pitch per 90 minutes.",
  shot_blocking_per90: "Opponent shots blocked by the player per 90 minutes.",
  clearances_per90: "Times the player clears the ball away from danger per 90 minutes.",
};

function Ratings() {
  return <>
    <h2>Reading a percentile</h2>
    <p>Each attribute ranks a player against others in the same position group for that season. The scale runs from 0 at the bottom to 100 at the top. Players who tie share a rank.</p>
    <figure className="rank-example">
      <figcaption><strong>80th percentile</strong> in Pass Accuracy</figcaption>
      <div className="rank-track" aria-hidden="true"><i /></div>
      <div className="rank-labels" aria-hidden="true"><span>0 · Lowest</span><span>50 · Median</span><span>100 · Highest</span></div>
      <p>This player ranks ahead of roughly 80 out of 100 peers for pass completion. Open <strong>Season Snapshot</strong> to see the percentage of passes they actually completed.</p>
    </figure>
    <h3>What “per 90” means</h3>
    <p>Divide the event count by minutes played, then multiply by 90. Six shots in 270 minutes gives two shots per 90. The Attributes panel ranks that rate against peers.</p>
    <h3>When you see a dash</h3>
    <p>ScoutDB leaves a value blank when the source is missing, the player has too few attempts, or the metric does not apply to their role. A zero is a recorded value.</p>
  </>;
}

function Glossary() {
  return <>
    <h2>Attribute glossary</h2>
    <p>These definitions describe the numbers behind the ranks in the Attributes panel.</p>
    {attributeGroups.map(({ title, rows }, index) => (
      <details className="attribute-definitions" key={title} open={index === 0}>
        <summary>{title}</summary>
        <dl>{rows.flatMap(([left, leftKey, right, rightKey]) => (
          [[left, leftKey], [right, rightKey]].map(([label, metric]) =>
            <div key={metric}><dt>{label}</dt><dd>{definitions[metric]}</dd></div>)
        ))}</dl>
      </details>
    ))}
  </>;
}

function Models() {
  return <>
    <h2>How the models work</h2>
    <h3>Player rating and trend</h3>
    <p>The card shows the latest point in the three-season Rating Trend. ScoutDB uses saved performance ratings when available for the player’s recorded seasons. Otherwise, it ranks role scores within each season, using players with at least 450 minutes.</p>
    <h3>Historical comparisons and projections</h3>
    <p>For attackers and midfielders, ScoutDB looks for earlier seasons from players in the same detailed position with similar statistical profiles. A smaller distance means a closer match.</p>
    <p>The report shows up to five matches. The next-season projection averages the available follow-up seasons from up to 20 comparable players. Check their minutes alongside their production when judging the estimate.</p>
    <h3>Team Fit</h3>
    <p>Choose a destination club from <strong>Scout</strong>. The score out of 100 combines playing style, squad need, formation and club level. Read the four components to see why a club scores highly.</p>
    <p>Where available, <strong>Chance of improvement</strong> estimates the likelihood of a higher role score <em>and</em> at least 900 minutes next season. That percentage answers a different question from Team Fit.</p>
  </>;
}

const sources = [
  ["Understat", "https://understat.com/", "Season production, expected goals (xG), expected assists (xA) and involvement in attacking moves."],
  ["Sofascore", "https://www.sofascore.com/football", "Match-event statistics used for passing, dribbling, duels and defensive attributes."],
  ["Transfermarkt", "https://www.transfermarkt.com/", "Player positions, club histories, biographical details and estimated market values."],
];

function Sources() {
  return <>
    <h2>Data sources and coverage</h2>
    <p>Season records cover 2014–15 through 2025–26 in the Premier League, La Liga, Bundesliga, Serie A and Ligue 1. The detailed attribute table covers 2025–26.</p>
    <dl className="source-list">{sources.map(([name, url, description]) => (
      <div key={name}><dt><a href={url} target="_blank" rel="noreferrer">{name} ↗</a></dt><dd>{description}</dd></div>
    ))}</dl>
    <h3>What the data can tell you</h3>
    <p>Match events show actions such as shots, passes and duels. ScoutDB has no direct tracking measurements for sprint speed, acceleration or off-ball movement. Attributes such as Vision and Attack Position infer patterns from recorded play.</p>
    <p>Minutes matter. One goal in a short substitute appearance can produce a high per-90 rate. Check the player’s minutes and attempts before drawing a conclusion.</p>
  </>;
}

const topics = { Ratings, Attributes: Glossary, Models, Sources };

function Guide() {
  const [topic, setTopic] = useState("Ratings");
  const Content = topics[topic];
  return <>
    <div className="guide-topics" role="group" aria-label="Guide topics">
      {Object.keys(topics).map((name) => (
        <button key={name} type="button" aria-pressed={topic === name} onClick={() => setTopic(name)}>{name}</button>
      ))}
    </div>
    <section key={topic} className="info-body" aria-label={topic} tabIndex={0}><Content /></section>
  </>;
}

function About() {
  return <div className="info-body">
    <h2>What if you could scout players like you do in FIFA, using stats from real matches?</h2>
    <p>That question got us started on ScoutDB, our capstone project. We liked how quickly a player card could catch our eye in Career Mode. We wanted to know what it would take to build one from the passes, shots and chances a player actually produces over a season.</p>
    <p>We brought several models together to look at the same player from different angles. Say a midfielder catches your eye for the chances they create. You can see how they compare with other midfielders, how similar players developed and whether their style fits the club you have in mind.</p>
    <h3>Built by</h3>
    <ul className="credit-links">
      <li><a href="https://github.com/nabilo999" target="_blank" rel="noreferrer">Nabil Said</a></li>
      <li><a href="https://github.com/ktan0" target="_blank" rel="noreferrer">Kevin Tan</a></li>
      <li><a href="https://github.com/ddayvian" target="_blank" rel="noreferrer">Davian Pena</a></li>
    </ul>
    <a className="project-link" href="https://github.com/nabilo999/Scout-DB" target="_blank" rel="noreferrer">View the project on GitHub <span aria-hidden="true">↗</span></a>
  </div>;
}

export default function ScoutInfoDialog({ page, onClose }) {
  const dialog = useRef(null);
  const guide = page === "guide";
  const title = guide ? "Guide" : "About ScoutDB";
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={`info-dialog ${guide ? "guide-dialog" : "about-dialog"}`}
      aria-labelledby="info-title" onClose={onClose}>
      <header className="info-header">
        <h1 id="info-title">{title}</h1>
        <button type="button" aria-label={`Close ${title}`} onClick={() => dialog.current.close()}>×</button>
      </header>
      {guide ? <Guide /> : <About />}
    </dialog>
  );
}
