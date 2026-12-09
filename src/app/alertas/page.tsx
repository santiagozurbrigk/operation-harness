import { computeAlerts } from "@/harness/alerts";
import { fmtDate, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  if (v === null || v === undefined) return "—";
  if (v instanceof Date) return fmtDate(v.toISOString());
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v);
  return String(v);
};

export default async function AlertsPage() {
  await requirePanel();
  const { alertas, avisos } = await computeAlerts();
  return (
    <>
      <h1>Alertas</h1>
      <p className="sub">Lo que necesita atención ahora, calculado en el momento sobre los datos reales. Las más urgentes primero.</p>
      {avisos.map((a) => <div className="note" key={a}>{a}</div>)}
      {!alertas.length && !avisos.length && <div className="empty">Nada para atender: ninguna regla está disparada.</div>}
      {alertas.map((a) => {
        const cols = a.items[0] ? Object.keys(a.items[0]) : [];
        return (
          <div className={`alert ${a.severidad}`} key={a.id}>
            <h3><span className={`pill ${a.severidad}`}>{a.severidad}</span>{a.titulo} · {a.cantidad}</h3>
            <div className="todo">{a.accion}</div>
            {cols.length > 0 && (
              <table>
                <thead><tr>{cols.map((c) => <th key={c}>{c.replaceAll("_", " ")}</th>)}</tr></thead>
                <tbody>{a.items.map((it, i) => <tr key={i}>{cols.map((c) => <td key={c}>{cell(it[c])}</td>)}</tr>)}</tbody>
              </table>
            )}
            {a.cantidad > a.items.length && a.items.length > 0 && <div className="more">Se muestran {a.items.length} de {a.cantidad}.</div>}
          </div>
        );
      })}
    </>
  );
}
