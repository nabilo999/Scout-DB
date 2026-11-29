# Scout DB frontend

Run the API from the repository root.

```powershell
py -3.12 -m pip install -r requirements.txt
py -3.12 -m uvicorn api:app --host 127.0.0.1 --port 8000
```

Run React in a second terminal.

```powershell
cd front-end
npm ci
npm run dev
```

Open http://127.0.0.1:5173 and search for a 2025–26 player. Vite proxies `/api` to FastAPI on port 8000. The player and team CSVs and `Attribute Dataset/report_attributes_32_percentiles_2025-26.csv` are read from the repository.

The report loads actual season results, attribute percentiles, historical lookalikes, and a three-season rating trend. It uses the saved attacker or midfielder ratings when the available seasons all have them. Otherwise, it ranks the existing role scores from the master player CSV within position and season, using a 450-minute minimum. The headline rating uses the latest point in that same series.

The app loads club branding and player photos from the public provider links and IDs in the datasets. It shows unavailable sections or neutral placeholders where data or an image is missing.

Use `npm run build` for the production frontend. Its same-origin `/api` requests need to be routed to a running FastAPI service.
