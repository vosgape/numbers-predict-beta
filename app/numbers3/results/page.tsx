type Numbers3Row = {
  date: string;
  draw: number;
  number: string;
};

async function getData(): Promise<Numbers3Row[]> {
  const res = await fetch("http://localhost:3000/api/numbers3/results?limit=30", {
    cache: "no-store",
  });

  const json = await res.json();

  if (!json.ok) return [];
  return (json.data ?? []) as Numbers3Row[];
}

export default async function Numbers3ResultsPage() {
  const rows = await getData();

  return (
    <main style={{ padding: 24 }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 16 }}>
        Numbers3 Results
      </h1>

      <div style={{ marginBottom: 12 }}>
        <a href="/api/numbers3/results?limit=30" target="_blank" rel="noreferrer">
          API（JSON）を開く
        </a>
      </div>

      <table style={{ borderCollapse: "collapse", minWidth: 600 }}>
        <thead>
          <tr>
            <th style={th}>date</th>
            <th style={th}>draw</th>
            <th style={th}>number</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.date}-${r.draw}-${r.number}`}>
              <td style={td}>{r.date}</td>
              <td style={td}>{r.draw}</td>
              <td style={td}>{r.number}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td style={td} colSpan={3}>
                データがありません（GAS/RAW_numbers3 を確認）
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}

const th: React.CSSProperties = {
  border: "1px solid #ccc",
  textAlign: "left",
  padding: "8px 10px",
  fontWeight: 700,
};

const td: React.CSSProperties = {
  border: "1px solid #ccc",
  padding: "8px 10px",
};
