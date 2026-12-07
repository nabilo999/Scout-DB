import Panel from "./Panel";
import { DistributionChart, RatingTrendChart } from "./Charts";

export default function OverviewPanel({ player, page, title }) {
  if (page === 0)
    return (
      <Panel title={title ?? "Attribute Profile"}>
        {player.distribution?.some((value) => value != null)
          ? <DistributionChart values={player.distribution} labels={player.distributionLabels} />
          : <p className="panel-message">No attribute ratings available.</p>}
      </Panel>
    );
  if (page === 1)
    return (
      <Panel title={`Season Snapshot · ${player.season}`}>
        {player.snapshot.length === 0 ? <p className="panel-message">No season statistics available.</p> : (
          <table className="snapshot-table">
            <tbody>
              {player.snapshot.map((row) => (
                <tr key={row[0]}>
                  <th scope="row">{row[0]}</th>
                  <td>{row[1]}</td>
                  {row.length === 4 ? (
                    <><th scope="row">{row[2]}</th><td>{row[3]}</td></>
                  ) : <td colSpan={2} />}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    );
  return (
    <Panel title={title ?? "Rating Trend"}>
      {player.trend?.seasons.some(({ percentile }) => percentile != null)
        ? <RatingTrendChart trend={player.trend} />
        : <p className="panel-message">No season ratings available.</p>}
    </Panel>
  );
}
