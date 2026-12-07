import { useEffect, useState } from "react";
import Landing from "./components/Landing";
import PlayerReport from "./components/PlayerReport";
import ScoutPage from "./components/ScoutPage";
import SigningPage from "./components/SigningPage";
import ShortlistPage from "./components/ShortlistPage";
import KeepLoanSellPage from "./components/KeepLoanSellPage";
import { usePlayerReport } from "./data/usePlayerReport";
import "./App.css";

function readRoute() {
  const [path, query] = window.location.hash.split("?");
  if (path === "#/keep-loan-sell") return { page: "keep-loan-sell" };
  if (path === "#/shortlist" || path === "#/shortlist/compare") {
    return { page: "shortlist", compare: path.endsWith("/compare"), firstId: new URLSearchParams(query).get("player") };
  }
  const signing = /^#\/signing(\/results)?(?:\?(.*))?$/.exec(window.location.hash);
  if (signing) return { page: "signing", results: !!signing[1], query: signing[2] ?? "" };
  const match = /^#\/(report|scout)\/(.+)$/.exec(window.location.hash);
  if (match) {
    try {
      return { page: match[1], id: decodeURIComponent(match[2]) };
    } catch {
      // A malformed player link opens search.
    }
  }
  const dialog = /^#\/(search|guide|about)$/.exec(window.location.hash);
  return { page: dialog?.[1] ?? "home" };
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

  function openReport(result) {
    setSelection(result);
    window.location.hash = `/report/${encodeURIComponent(result.id)}`;
  }

  if (route.page === "keep-loan-sell") return <KeepLoanSellPage />;
  if (route.page === "shortlist") return <ShortlistPage compare={route.compare} firstId={route.firstId} onScout={openReport} />;
  if (route.page === "signing") return (
    <SigningPage results={route.results} query={route.query} onScout={openReport} />
  );
  if (!route.id) return (
    <Landing
      page={route.page}
      onOpen={(page) => {
        window.history.pushState({ fromLanding: true }, "", `#/${page}`);
        setRoute(readRoute());
      }}
      onClose={() => {
        if (window.history.state?.fromLanding) {
          window.history.back();
          return;
        }
        window.history.replaceState(null, "", "#/");
        setRoute(readRoute());
      }}
      onScout={openReport}
    />
  );
  return <ReportSession key={route.id} id={route.id} page={route.page}
    name={selection?.id === route.id ? selection.name : null} />;
}

function ReportSession({ id, page, name }) {
  const { player, error } = usePlayerReport(id);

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
          <a className="action-button" href="#/search">← New Search</a>
        </div>
      </main>
    );
  }
  if (page === "scout") return <ScoutPage player={player} playerId={id} />;
  return <PlayerReport player={player} playerId={id} />;
}
