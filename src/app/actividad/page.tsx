import { NotConfiguredError } from "@/harness/db";
import { ACTIVITY_TYPES, platformActivity, type ActivityRow, type ActivityType } from "@/harness/activity";
import { fmtDate, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";

const VENTANAS = [[24, "Últimas 24 h"], [72, "3 días"], [168, "7 días"], [720, "30 días"]] as const;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ tipo?: string; horas?: string }> }) {
  await requirePanel();
  const f = await searchParams;
  const tipo = ACTIVITY_TYPES.includes(f.tipo as ActivityType) ? (f.tipo as ActivityType) : undefined;
  const horas = VENTANAS.some(([h]) => String(h) === f.horas) ? Number(f.horas) : 24;
  let rows: ActivityRow[] = [];
  let problem: string | null = null;
  try {
    rows = await platformActivity({ horas, tipo, limite: 300 });
  } catch (e) {
    problem = e instanceof NotConfiguredError ? "Genesis Platform todavía no está conectada." : (e as Error).message;
  }
  const counts = Map.groupBy(rows, (r) => r.tipo);
  return (
    <>
      <h1>Actividad del negocio</h1>
      <p className="sub">Lo que fue pasando en Genesis Platform: leads, cobros, clientes, campus, formularios y tareas. Se lee directo de la plataforma, sin modificarla.</p>
      <form className="filters" method="get">
        <select name="horas" defaultValue={String(horas)}>{VENTANAS.map(([h, l]) => <option key={h} value={h}>{l}</option>)}</select>
        <select name="tipo" defaultValue={tipo ?? ""}>
          <option value="">Todo</option>
          {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button type="submit">Filtrar</button>
        <span className="live">{rows.length} eventos{rows.length === 300 ? " (los 300 más nuevos)" : ""} · {[...counts].map(([t, r]) => `${t} ${r.length}`).join(" · ")}</span>
      </form>
      {problem ? <div className="note">{problem}</div> : !rows.length ? <div className="empty">Sin actividad en esta ventana.</div> : (
        <table>
          <thead><tr><th style={{ width: 150 }}>Cuándo</th><th style={{ width: 170 }}>Evento</th><th>Quién / qué</th><th>Detalle</th><th style={{ width: 130 }}>Hecho por</th><th style={{ width: 130 }}>Lanzamiento</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="mono">{fmtDate(r.at)}</td>
                <td><span className="pill">{r.tipo}</span> {r.evento}</td>
                <td>{r.titulo}</td>
                <td>{r.detalle ?? ""}</td>
                <td>{r.quien ?? ""}</td>
                <td className="mono">{r.lanzamiento ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
