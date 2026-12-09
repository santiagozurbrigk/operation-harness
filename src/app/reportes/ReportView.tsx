import type { DailyReport, DayNumbers } from "@/harness/report";

const LABELS: [keyof DayNumbers, string, boolean][] = [
  ["registros", "Registros", false], ["califican", "Califican", false], ["contactos_sdr", "Contactos del SDR", false],
  ["aplicaciones", "Aplicaciones", false], ["agendas", "Agendas", false], ["ventas", "Ventas", false],
  ["monto_vendido", "Vendido", true], ["cobrado", "Cobrado", true], ["clientes_nuevos", "Clientes nuevos", false],
];
const money = (n: number) => "USD " + Math.round(n).toLocaleString("es-AR");

export function ReportView({ r }: { r: DailyReport }) {
  return (
    <>
      {!r.dia_completo && <div className="note">El día todavía no terminó: son los números hasta el momento en que se generó.</div>}
      {r.avisos.map((a) => <div className="note" key={a}>{a}</div>)}
      <div className="stats">
        {LABELS.map(([k, label, isMoney]) => {
          const now = Number(r.numeros[k]), prev = Number(r.dia_anterior[k]), diff = now - prev;
          return (
            <div className="stat" key={k}>
              <div className="n">{isMoney ? money(now) : now}</div>
              <div className="l">{label}</div>
              <div className={`d ${diff > 0 ? "up" : diff < 0 ? "down" : ""}`}>
                {diff === 0 ? "igual que el día anterior" : `${diff > 0 ? "+" : "−"}${isMoney ? money(Math.abs(diff)) : Math.abs(diff)} vs. día anterior`}
              </div>
            </div>
          );
        })}
      </div>
      <h2>Lanzamientos vigentes</h2>
      {!r.lanzamientos_vigentes.length ? <div className="empty">No hay lanzamientos vigentes.</div> : (
        <table>
          <thead><tr><th>Lanzamiento</th><th>Registros</th><th>Califican</th><th>Aplicaron</th><th>Ventas</th><th style={{ width: 280 }}>Cobrado en cierres / meta</th></tr></thead>
          <tbody>{r.lanzamientos_vigentes.map((l) => {
            const pct = l.meta_de_cash ? Math.min(100, Math.round((l.cobrado_en_cierres / l.meta_de_cash) * 100)) : null;
            return (
              <tr key={l.id}>
                <td>{l.nombre}<div className="mono" style={{ color: "var(--mut)" }}>{l.id}</div></td>
                <td>{l.registros}</td><td>{l.califican}</td><td>{l.aplicaron}</td><td>{l.ventas}</td>
                <td>{money(l.cobrado_en_cierres)}{l.meta_de_cash ? ` de ${money(l.meta_de_cash)} (${pct}%)` : ""}
                  {pct !== null && <div className="bar"><i style={{ width: `${pct}%` }} /></div>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      )}
      <h2>Alertas al generar el reporte</h2>
      {!r.alertas.length ? <div className="empty">Sin alertas.</div> : (
        <table>
          <tbody>{r.alertas.map((a) => (
            <tr key={a.id}><td style={{ width: 90 }}><span className={`pill ${a.severidad}`}>{a.severidad}</span></td><td>{a.titulo}</td><td style={{ width: 80 }}>{a.cantidad}</td></tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
