"""Small local API that lets the React page call the Python scouting model."""

from contextlib import asynccontextmanager
import csv
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from typing import Optional
from urllib.parse import quote, unquote

import matplotlib
# The server can save Matplotlib images without opening a desktop window.
matplotlib.use("Agg")
import pandas as pd
from fastapi import Cookie, FastAPI, HTTPException, Query, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel

from nearest_neighbors import DATA_DIR, find_similar_players
from scout_reports import get_scout_reports


# Load shared tables and build the player lookup before accepting requests.
@asynccontextmanager
async def lifespan(app):
    get_scout_reports()
    # FastAPI serves requests while this function is paused at yield.
    yield


# Uvicorn loads this object when we start it with uvicorn api:app.
app = FastAPI(title="Scout DB", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=100_000, compresslevel=4)
GRAPH_PATH = Path(__file__).parent / "player_similarity.png"
SQUAD_CSV = Path(__file__).parent / "ksl" / "recommendations.csv"

# The older prototype searches by name. Read just the player columns
# from the attack and midfield CSVs, then stack the two lists.
names = pd.concat(
    [
        pd.read_csv(DATA_DIR / "players_attack.csv", usecols=["player"])["player"],
        pd.read_csv(DATA_DIR / "players_midfield.csv", usecols=["player"])["player"],
    ]
)
# Drop missing names and duplicates, then sort regardless of capitalization.
PLAYER_NAMES = sorted(names.dropna().astype(str).drop_duplicates().tolist(), key=str.casefold)


class ReportRequest(BaseModel):
    # This is the shape of the JSON body required by the older report route.
    player_name: str
    # Set when the report's warning says the latest season has too few minutes.
    use_regular_season: bool = False
    # Set when several players share the requested name.
    player_id: Optional[int] = None

# The decorator tells FastAPI to call this function for GET /api/players.
# FastAPI reads q from the URL, as in /api/players?q=Will.
@app.get("/api/players")
def search_players(q: str = Query(default="", max_length=80)):
    # Ignore spaces at the ends and differences in capitalization.
    query = q.strip().casefold()
    if not query:
        return []
    # Return up to 12 names that start with what the user typed.
    return [name for name in PLAYER_NAMES if name.casefold().startswith(query)][:12]


# The older prototype sends the player name in a POST request body.
@app.post("/api/report")
def create_report(request: ReportRequest, response: Response):
    try:
        # Call the model like any Python function. FastAPI sends the returned
        # report data as JSON.
        report = find_similar_players(
            request.player_name,
            show_graph=False,
            return_report=True,
            use_regular_season=request.use_regular_season,
            player_id=request.player_id,
            save_graph=False, verbose=False,
        )
        # The graph request can reach a different serverless instance.
        response.set_cookie("scout_graph", quote(request.model_dump_json()), path="/api/graph", httponly=True)
        return report
    except ValueError as error:
        # Tell the browser when the requested report cannot be found.
        raise HTTPException(status_code=404, detail=str(error)) from error
    except Exception as error:
        # An unexpected backend error is reported as HTTP 500.
        raise HTTPException(status_code=500, detail=str(error)) from error


# The older prototype requests the saved chart as a separate image.
@app.get("/api/graph")
def get_graph(scout_graph: Optional[str] = Cookie(default=None)):
    if scout_graph:
        try:
            selection = ReportRequest.model_validate_json(unquote(scout_graph))
            image = BytesIO()
            find_similar_players(
                selection.player_name, player_id=selection.player_id,
                use_regular_season=selection.use_regular_season, show_graph=False,
                graph_output=image, verbose=False,
            )
            return Response(image.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"})
        except ValueError as error:
            raise HTTPException(status_code=400, detail="Invalid graph selection.") from error
    if not GRAPH_PATH.exists():
        raise HTTPException(status_code=404, detail="Generate a report to create the graph.")
    # Request a fresh copy each time because the image file can be overwritten.
    return FileResponse(GRAPH_PATH, media_type="image/png", headers={"Cache-Control": "no-store"})


# The current React frontend uses /api/scout. Search the shared catalog
# and return player records with the IDs React needs to open a report.
@app.get("/api/scout/players")
def scout_players(q: str = Query(default="", max_length=80)):
    return get_scout_reports().search(q)


@app.get("/api/scout/signings")
def signing_catalog():
    return JSONResponse(get_scout_reports().signing_catalog())


@lru_cache(maxsize=1)
def saved_squads(file_version):
    """Index a single generated season. A replaced CSV gets a fresh index."""
    squads = {}
    with SQUAD_CSV.open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            club = row["club"]
            if club not in squads:
                squads[club] = {"club": club, "league": row["league"], "season": row["season"], "players": []}
            squads[club]["players"].append({
                "id": row["understat_player_id"], "name": row["player"], "position": row["tm_sub_position"],
                "age": row["age"], "call": row["call"], "reason": row["reason"],
            })
    return squads


@app.get("/api/scout/keep-loan-sell")
def keep_loan_sell(club: Optional[str] = Query(default=None, max_length=100)):
    try:
        squads = saved_squads(SQUAD_CSV.stat().st_mtime_ns)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail="The squad recommendations are unavailable.") from error
    if club is None:
        return [{"club": s["club"], "league": s["league"], "season": s["season"]} for s in squads.values()]
    if club not in squads:
        raise HTTPException(status_code=404, detail="No saved recommendations for this club.")
    return squads[club]


# FastAPI takes player_id from the URL and passes it into the function.
@app.get("/api/scout/report/{player_id}")
def scout_report(player_id: str):
    scouting = get_scout_reports()
    # A direct report URL must follow the same season restriction as search.
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    return scouting.report(player_id)


@app.get("/api/scout/report/{player_id}/development-focus")
def scout_development_focus(player_id: str):
    scouting = get_scout_reports()
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    if not player_id.isdecimal() or not scouting.attributes.get(player_id):
        return {"reason": "This player has no linked attribute profile for the development comparison."}
    return scouting.development_focus.for_player(int(player_id))


# The player card uses this route as the source of its portrait image.
@app.get("/api/scout/portrait/{player_id}")
def scout_portrait(player_id: str):
    scouting = get_scout_reports()
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    # A missing photo gives React a chance to use its placeholder.
    url = scouting.portrait(player_id)
    if url is None:
        raise HTTPException(status_code=404, detail="Player photo unavailable.")
    # Tell the browser where to fetch the picture. It can cache the redirect
    # for one hour.
    return RedirectResponse(url, headers={"Cache-Control": "public, max-age=3600"})


# React requests the club colors separately after loading the main report.
@app.get("/api/scout/report/{player_id}/club-colors")
def scout_club_colors(player_id: str):
    scouting = get_scout_reports()
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    return scouting.colors(player_id)


@app.get("/api/scout/clubs")
def scout_clubs():
    return get_scout_reports().destination_clubs()


@app.get("/api/scout/report/{player_id}/team-fit/{club_id}")
def scout_team_fit(player_id: str, club_id: int):
    scouting = get_scout_reports()
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    if club_id not in scouting.destination_teams.index:
        raise HTTPException(status_code=404, detail="Club not found for this season.")
    return scouting.team_fit(player_id, club_id)


@app.get("/api/scout/report/{player_id}/club-fit")
def scout_club_fit(player_id: str):
    scouting = get_scout_reports()
    if player_id not in scouting.report_player_ids:
        raise HTTPException(status_code=404, detail="Player not found.")
    return scouting.club_fit(player_id)
