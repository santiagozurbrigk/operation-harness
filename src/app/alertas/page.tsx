import type { Metadata } from "next";
import { computeAlerts } from "@/harness/alerts";
import { Icon } from "@/components/Icon";
import { Empty, Note, PageHeader, Stat } from "@/components/ui";
import { fmtDate, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Alertas" };

const cell = (v: unknown) => {
  if (v === null || v === undefined) return "—";
  if (v instanceof Date) return fmtDate(v.toISOString());
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v);
  return String(v);
};
const head = (c: string) => { const s = c.replaceAll("_", " "); return s[0].toUpperCase() + s.slice(1); };

export default async function AlertsPage() {
  await requirePanel();
  const { alertas, avisos } = await computeAlerts();
  const by = (s: string) => alertas.filter((a) => a.severidad === s).length;
  return (
    <>
      <PageHeader title="Alertas" sub="Lo que necesita atención ahora, calculado en el momento sobre los datos reales. Las más urgentes primero; tocá una para ver los casos." />
      {avisos.map((a) => <Note key={a}>{a}</Note>)}
      {alertas.length > 0 && (
        <div className="stats" style={{ marginBottom: 20 }}>
          <Stat label="Urgentes" value={by("alta")} /><Stat label="Para revisar" value={by("media")} /><Stat label="Menores" value={by("baja")} />
        </div>
      )}
      {!alertas.length && !avisos.length && <Empty icon="check">Nada para atender: ninguna regla está disparada.</Empty>}
      {alertas.map((a, i) => {
        const cols = a.items[0] ? Object.keys(a.items[0]) : [];
        return (
          <details className={`alert ${a.severidad}`} key={a.id} open={i === 0 && a.severidad === "alta"}>
            <summary>
              <span className={`pill ${a.severidad}`}>{a.severidad}</span>
              <span><span className="t">{a.titulo}</span><br /><span className="todo">{a.accion}</span></span>
              <span className="count">{a.cantidad}</span>
              <Icon name="chevron" className="chev" />
            </summary>
            {cols.length > 0 && (
              <div className="body">
                <table>
                  <thead><tr>{cols.map((c) => <th key={c}>{head(c)}</th>)}</tr></thead>
                  <tbody>{a.items.map((it, j) => <tr key={j}>{cols.map((c) => <td key={c}>{cell(it[c])}</td>)}</tr>)}</tbody>
                </table>
              </div>
            )}
            {a.cantidad > a.items.length && a.items.length > 0 && <div className="more">Se muestran los {a.items.length} más urgentes de {a.cantidad}.</div>}
          </details>
        );
      })}
    </>
  );
}
