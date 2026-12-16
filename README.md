# ScoutDB

ScoutDB helps football scouts compare players, build shortlists and evaluate potential signings across Europe’s five major leagues. It combines **12 seasons of match data** with player cards, historical comparisons and club-specific fit scores.

[![Try ScoutDB](docs/media/try.svg)](https://scout-db-capstone.vercel.app/) [![Run Locally](docs/media/run.svg)](#run-locally) [![Data Dictionary](docs/media/data.svg)](docs/data-dictionary.md) [![Team](docs/media/team.svg)](#team)

[![ScoutDB walkthrough showing a search for Bukayo Saka, his player report, historical comparisons and team fit at Barcelona](docs/media/scoutdb.gif)](docs/media/scoutdb.mp4)

## Would Bukayo Saka fit Barcelona?

Start with **Search Player** and select Bukayo Saka. His 2025–26 Arsenal report puts him in the **95th percentile for chances created per 90** among his position group. The season snapshot lets you check the underlying numbers alongside his 2,239 league minutes.

![Bukayo Saka’s player card, attribute chart and position-relative percentiles](docs/media/player.png)

Switch from **Attributes** to **Projections** to see which past seasons most closely resemble Saka’s. Solly March’s 2022–23 season at Brighton is the nearest match. The projection draws on the following seasons of up to 20 comparable players.

![Next-season estimates alongside the five closest historical player seasons](docs/media/projections.png)

Select **Scout → La Liga → Barcelona**. Saka scores **40/100 for team fit** despite a perfect formation match. With squad need at just 10/100, how many minutes would actually be available on the right wing?

![Barcelona fit breakdown showing playing style, squad need, formation, club level and development outlook](docs/media/fit.png)

## Other scouting workflows

| Goal | Where to start |
| --- | --- |
| Find a winger within budget | **Find a Signing** filters players by role, age, market value and attribute thresholds. |
| Choose between two targets | **Add to Shortlist** saves players in your browser. Open **Shortlist** to compare them side by side. |
| Review an existing squad | **Keep Loan Sell** explains each recommendation and flags players with too little evidence for a call. |

## How it works

The [React and Vite frontend](front-end/src/) calls a [FastAPI service](api.py). Python, pandas and scikit-learn power the reports.

- [Player reports](scout_reports.py) combine season records with position-specific attribute percentiles. A percentile of 95 means the player ranks ahead of roughly 95% of peers.
- [Historical comparisons](nearest_neighbors.py) use nearest neighbors on standardized statistics for attackers and midfielders. Smaller distances indicate more similar seasons.
- [Team Fit](teamfit/README.md) scores playing style, squad need, formation and club level. A separate model estimates the chance of improving a player’s role score while playing at least 900 minutes next season.
- [Keep, Loan, Sell](ksl/README.md) combines model predictions with squad management rules to recommend a next step for each player.

Season records span **2014–15 through 2025–26** across the Premier League, La Liga, Bundesliga, Serie A and Ligue 1. [Understat](https://understat.com/) supplies production and expected goals data, [Transfermarkt](https://www.transfermarkt.com/) provides player histories and market values, and [Sofascore](https://www.sofascore.com/football) supplies match events for the 2025–26 attribute table.

## Run locally

Use Python 3.12 and Node.js 22.12+ with npm. The repository includes the datasets and fitted Team Fit model.

**1. Start the API** from the repository root.

```sh
git clone https://github.com/nabilo999/Scout-DB.git
cd Scout-DB
python -m venv .venv
```

Activate the environment with `.\.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` on macOS and Linux.

```sh
python -m pip install -r requirements.txt
python -m uvicorn api:app --port 8000
```

**2. Start the frontend** in a second terminal from the repository root.

```sh
cd front-end
npm ci
npm run dev
```

Once the API finishes loading the scouting tables, open [ScoutDB](http://localhost:5173) or explore the [interactive API docs](http://127.0.0.1:8000/docs).

## Team

Built as a capstone project by [Nabil Said](https://github.com/nabilo999), [Kevin Tan](https://github.com/ktan0) and [Davian Pena](https://github.com/ddayvian).
