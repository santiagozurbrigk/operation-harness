export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Cargando">
      <div className="skel" style={{ height: 30, width: 220, marginBottom: 10 }} />
      <div className="skel" style={{ height: 16, width: 420, maxWidth: "80%", marginBottom: 26 }} />
      <div className="stats">{Array.from({ length: 5 }, (_, i) => <div key={i} className="skel" style={{ height: 92 }} />)}</div>
      <div className="skel" style={{ height: 280, marginTop: 24 }} />
    </div>
  );
}
