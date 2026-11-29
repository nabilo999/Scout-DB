# Scout DB frontend

The React frontend uses the FastAPI scouting service. During local development, Vite proxies `/api` to port 8000. The API reads the player and team CSVs and `Attribute Dataset/report_attributes_32_percentiles_2025-26.csv` from the repository.

The report loads actual season results, attribute percentiles, historical lookalikes, and a three-season rating trend. It uses the saved attacker or midfielder ratings when the available seasons all have them. Otherwise, it ranks the existing role scores from the master player CSV within position and season, using a 450-minute minimum. The headline rating uses the latest point in that same series.

The app loads club branding and player photos from the public provider links and IDs in the datasets. It shows unavailable sections or neutral placeholders where data or an image is missing.
