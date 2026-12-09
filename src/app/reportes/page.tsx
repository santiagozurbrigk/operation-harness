import type { Metadata } from "next";
import Link from "next/link";
import { isConfigured } from "@/harness/db";
import { buildReport, listReports, todayAR, type DailyReport } from "@/harness/report";
import { Empty, Note, PageHeader, Section } from "@/components/ui";
import { fmtDate, longDay, money, requirePanel } from "@/lib/panel";
import { ReportView } from "./ReportView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reportes" };

export default async function ReportsPage() {
  await requirePanel();
  let today: DailyReport | null = null;
  let problem: string | null = null;
  try { today = await buildReport(todayAR()); } catch (e) { problem = (e as Error).message; }
  const saved = await listReports(30).catch(() => []);
  return (
    <>
      <PageHeader title="Reportes" sub={`Hoy, ${longDay(todayAR())}, hasta ahora. Abajo, el reporte guardado de cada día cerrado (días de calendario de Argentina).`} />
      {!isConfigured("CRON_SECRET") && <Note>Falta CRON_SECRET: la tarea diaria que guarda los reportes no puede correr.</Note>}
      {problem && <Note tone="bad">{problem}</Note>}
      {today && <ReportView r={today} />}
      <Section title="Días anteriores">
        {!saved.length ? <Empty>Todavía no hay reportes guardados. El primero se guarda mañana a la mañana.</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th>Día</th><th className="right">Registros</th><th className="right">Califican</th><th className="right">Ventas</th><th className="right">Cobrado</th><th className="right">Alertas urgentes</th><th>Guardado</th></tr></thead>
            <tbody>{saved.map((s) => (
              <tr key={s.dia}>
                <td><Link href={`/reportes/${s.dia}`} className="link">{longDay(s.dia)}</Link></td>
                <td className="right num">{s.numeros.registros}</td><td className="right num">{s.numeros.califican}</td><td className="right num">{s.numeros.ventas}</td>
                <td className="right num">{money(s.numeros.cobrado)}</td><td className="right num">{s.alertas_altas}</td>
                <td className="mut nowrap">{fmtDate(s.generado)} · {s.por}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Section>
    </>
  );
}
