import Link from "next/link";
import { isConfigured } from "@/harness/db";
import { buildReport, listReports, todayAR, type DailyReport } from "@/harness/report";
import { fmtDate, requirePanel } from "@/lib/panel";
import { ReportView } from "./ReportView";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  await requirePanel();
  let today: DailyReport | null = null;
  let problem: string | null = null;
  try { today = await buildReport(todayAR()); } catch (e) { problem = (e as Error).message; }
  const saved = await listReports(30).catch(() => []);
  return (
    <>
      <h1>Reportes</h1>
      <p className="sub">Hoy hasta ahora, y abajo el reporte guardado de cada día cerrado. Los días son de calendario de Argentina.</p>
      {!isConfigured("CRON_SECRET") && <div className="note">Falta CRON_SECRET: la tarea diaria que guarda los reportes no puede correr.</div>}
      {problem && <div className="note">{problem}</div>}
      {today && (<><h2>Hoy · {today.dia}</h2><ReportView r={today} /></>)}
      <h2>Días anteriores</h2>
      {!saved.length ? <div className="empty">Todavía no hay reportes guardados. El primero se guarda mañana a la mañana.</div> : (
        <table>
          <thead><tr><th>Día</th><th>Registros</th><th>Califican</th><th>Ventas</th><th>Cobrado</th><th>Alertas altas</th><th>Guardado</th></tr></thead>
          <tbody>{saved.map((s) => (
            <tr key={s.dia}>
              <td className="mono"><Link href={`/reportes/${s.dia}`} style={{ color: "var(--acc)" }}>{s.dia}</Link></td>
              <td>{s.numeros.registros}</td><td>{s.numeros.califican}</td><td>{s.numeros.ventas}</td>
              <td>USD {Math.round(s.numeros.cobrado).toLocaleString("es-AR")}</td><td>{s.alertas_altas}</td>
              <td>{fmtDate(s.generado)} · {s.por}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
