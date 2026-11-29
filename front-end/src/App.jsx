import { useEffect, useState } from "react";
import Landing from "./components/Landing";
import PlayerReport from "./components/PlayerReport";
import ScoutPage from "./components/ScoutPage";
import { getClubColors, getReport } from "./data/scoutApi";
import { reportView } from "./data/scoutReport";
import "./App.css";

function readRoute() {
  const match = /^#\/(report|scout)\/(.+)$/.exec(window.location.hash);
  if (match) {
    try {
      return { page: match[1], id: decodeURIComponent(match[2]) };
    } catch {
      // A malformed player link opens search.
    }
  }
  return { page: "search" };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [selection, setSelection] = useState(null);
  useEffect(() => {
    function navigate() {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  if (!route.id) return <Landing onScout={(result) => {
    setSelection(result);
    window.location.hash = `/report/${encodeURIComponent(result.id)}`;
  }} />;
  return <ReportSession key={route.id} id={route.id} page={route.page}
    name={selection?.id === route.id ? selection.name : null} />;
}

function ReportSession({ id, page, name }) {
  const [player, setPlayer] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;

    async function load() {
      try {
        const report = await getReport(id, signal);
        if (signal.aborted) return;
        setPlayer(reportView(report));
      } catch (failure) {
        if (!signal.aborted) setError(failure.message);
        return;
      }
      try {
        const colors = await getClubColors(id, signal);
        if (!signal.aborted && colors.primary) {
          setPlayer((current) => ({ ...current, clubColor: colors.primary, clubTextColor: colors.text }));
        }
      } catch {
        // The report keeps its neutral palette if club branding is unavailable.
      }
    }

    void load();
    return () => request.abort();
  }, [id]);

  if (!player) {
    return (
      <main className="loading-screen">
        <div className="report-loading">
          {error ? <p role="alert">{error}</p> : (
            <div role="status">
              <div className="spinner" />
              <p>{name ? `Preparing ${name}’s report` : "Preparing player report"}</p>
            </div>
          )}
          <a className="action-button" href="#/">← New Search</a>
        </div>
      </main>
    );
  }
  if (page === "scout") return <ScoutPage player={player} playerId={id} />;
  return <PlayerReport player={player} playerId={id} />;
}
