import Panel from "./Panel";

export default function Projections({ player }) {
  return (
    <div className="projection-panels">
      <Panel title="Projected Next Season">
        {player.projections.length ? (
          <table className="projection-table">
            <tbody>
              {player.projections.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="panel-message">No next-season projection available.</p>}
      </Panel>
      <Panel title="Historical Comparisons">
        {player.similar.length ? (
          <table className="similar-table">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Player</th>
                <th scope="col">Club</th>
                <th scope="col">Season</th>
                <th scope="col">Distance</th>
              </tr>
            </thead>
            <tbody>
              {player.similar.map((item, index) => (
                <tr key={`${item.name}-${item.season}-${index}`}>
                  <td>{index + 1}</td>
                  <th scope="row">{item.name}</th>
                  <td>{item.club}</td>
                  <td><span className="season-badge">{item.season}</span></td>
                  <td>{item.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="panel-message">No historical comparisons available.</p>}
      </Panel>
    </div>
  );
}
