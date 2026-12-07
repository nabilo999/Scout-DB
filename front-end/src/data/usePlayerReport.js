import { useEffect, useState } from "react";
import { getClubColors, getReport } from "./scoutApi";
import { reportView } from "./scoutReport";

export function usePlayerReport(id) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    const request = new AbortController();
    const { signal } = request;

    async function load() {
      try {
        const report = await getReport(id, signal);
        if (signal.aborted) return;
        setResult({ id, player: reportView(report) });
      } catch (failure) {
        if (!signal.aborted) setResult({ id, error: failure.message });
        return;
      }
      try {
        const colors = await getClubColors(id, signal);
        if (!signal.aborted && colors.primary) {
          setResult(current => ({ id, player: { ...current.player, clubColor: colors.primary, clubTextColor: colors.text } }));
        }
      } catch {
        // The report keeps its neutral palette if club branding is unavailable.
      }
    }

    void load();
    return () => request.abort();
  }, [id, attempt]);

  function retry() { setResult(null); setAttempt(n => n + 1); }
  return { ...(result?.id === id ? result : {}), retry };
}
