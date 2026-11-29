function Rating({ value }) {
  if (value == null) {
    return <span className="rating rating-unavailable" title="Rating unavailable">—</span>;
  }

  const display = Math.round(value);
  let color = "red";
  if (display >= 90) color = "dark-green";
  else if (display >= 80) color = "green";
  else if (display >= 70) color = "yellow";
  else if (display >= 50) color = "orange";
  return <span className={"rating rating-" + color}>{display}</span>;
}
export default function Attributes({ groups }) {
  return (
    <div className="attributes">
      {groups.map((group) => (
        <section className="attribute-group" key={group.title}>
          <h3>{group.title}</h3>
          {group.rows.map((row) => (
            <div className="attribute-row" key={row[0]}>
              <div>
                <span>{row[0]}</span>
                <Rating value={row[1]} />
              </div>
              {row[2] && (
                <div>
                  <span>{row[2]}</span>
                  <Rating value={row[3]} />
                </div>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
