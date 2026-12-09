import { computeAlerts, type Severity } from "./alerts";
import { getPool, isConfigured, readOnly } from "./db";

const ENV = "HARNESS_DATABASE_URL";
export const TZ = "America/Argentina/Buenos_Aires";

export interface DayNumbers {
  registros: number; califican: number; contactos_sdr: number; aplicaciones: number; agendas: number;
  ventas: number; monto_vendido: number; cobrado: number; clientes_nuevos: number;
}

export interface DailyReport {
  dia: string;
  generado: string;
  dia_completo: boolean;
  numeros: DayNumbers;
  dia_anterior: DayNumbers;
  lanzamientos_vigentes: {
    id: string; nombre: string; fecha: string | null; cierre_de_ventas: string | null;
    registros: number; califican: number; aplicaron: number; ventas: number; cobrado_en_cierres: number; meta_de_cash: number | null;
  }[];
  alertas: { id: string; severidad: Severity; titulo: string; cantidad: number }[];
  avisos: string[];
}

export function todayAR(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}
export function shiftDay(day: string, delta: number): string {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const NUMBERS_SQL = `
  with r as (select ($1::date)::timestamp at time zone '${TZ}' as desde, ($1::date + 1)::timestamp at time zone '${TZ}' as hasta)
  select
    (select count(*) from lead_launches, r where optin_at >= r.desde and optin_at < r.hasta)::int as registros,
    (select count(*) from lead_launches, r where optin_at >= r.desde and optin_at < r.hasta and califica)::int as califican,
    (select count(*) from lead_events, r where created_at >= r.desde and created_at < r.hasta and kind in ('contacto', 'dial'))::int as contactos_sdr,
    (select count(*) from lead_launches, r where applied_at >= r.desde and applied_at < r.hasta)::int as aplicaciones,
    (select count(*) from sales_calls, r where created_at >= r.desde and created_at < r.hasta)::int as agendas,
    (select count(*) from sales_calls, r where result = 'cerro' and closed_at >= r.desde and closed_at < r.hasta)::int as ventas,
    (select coalesce(sum(amount_total), 0) from sales_calls, r where result = 'cerro' and closed_at >= r.desde and closed_at < r.hasta)::float as monto_vendido,
    (select coalesce(sum(amount), 0) from payments where paid_at = $1::date)::float as cobrado,
    (select count(*) from clients, r where created_at >= r.desde and created_at < r.hasta)::int as clientes_nuevos`;

/** Arma el reporte de un día (día calendario de Argentina). Solo lee. */
export async function buildReport(day: string): Promise<DailyReport> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Fecha inválida (AAAA-MM-DD).");
  const { numeros, anterior, lanzamientos } = await readOnly("PLATFORM_DATABASE_URL", async (q) => ({
    numeros: (await q(NUMBERS_SQL, [day]))[0] as unknown as DayNumbers,
    anterior: (await q(NUMBERS_SQL, [shiftDay(day, -1)]))[0] as unknown as DayNumbers,
    lanzamientos: await q(
      `select la.id, la.name as nombre, la.starts_at as fecha, la.sales_close_at as cierre_de_ventas, la.cash_goal::float as meta_de_cash,
              count(ll.id)::int as registros, count(ll.id) filter (where ll.califica)::int as califican,
              count(ll.id) filter (where ll.applied_at is not null)::int as aplicaron,
              (select count(*) from sales_calls sc join lead_launches x on x.id = sc.lead_launch_id where x.launch_id = la.id and sc.result = 'cerro')::int as ventas,
              (select coalesce(sum(sc.amount_collected), 0) from sales_calls sc join lead_launches x on x.id = sc.lead_launch_id where x.launch_id = la.id and sc.result = 'cerro')::float as cobrado_en_cierres
         from launches la left join lead_launches ll on ll.launch_id = la.id
        where la.is_current group by la.id order by la.starts_at`),
  }));
  const { alertas, avisos } = await computeAlerts();
  return {
    dia: day, generado: new Date().toISOString(), dia_completo: day < todayAR(),
    numeros, dia_anterior: anterior,
    lanzamientos_vigentes: lanzamientos.map((l) => ({ ...l, fecha: l.fecha ? new Date(l.fecha as string).toISOString() : null })) as unknown as DailyReport["lanzamientos_vigentes"],
    alertas: alertas.map(({ id, severidad, titulo, cantidad }) => ({ id, severidad, titulo, cantidad })),
    avisos,
  };
}

export async function saveReport(report: DailyReport, by: string): Promise<void> {
  if (!isConfigured(ENV)) throw new Error("Falta HARNESS_DATABASE_URL: no hay dónde guardar reportes.");
  await getPool(ENV).query(
    `insert into public.harness_reports (day, generated_by, data) values ($1, $2, $3)
     on conflict (day) do update set data = excluded.data, generated_by = excluded.generated_by, created_at = now()`,
    [report.dia, by, JSON.stringify(report)],
  );
}

export async function getReport(day: string): Promise<DailyReport | null> {
  if (!isConfigured(ENV) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const { rows } = await getPool(ENV).query("select data from public.harness_reports where day = $1", [day]);
  return rows[0]?.data ?? null;
}

export async function listReports(limit = 30): Promise<{ dia: string; generado: string; por: string; numeros: DayNumbers; alertas_altas: number }[]> {
  if (!isConfigured(ENV)) return [];
  const { rows } = await getPool(ENV).query(
    "select day::text as dia, created_at, generated_by, data from public.harness_reports order by day desc limit $1", [limit]);
  return rows.map((r) => ({
    dia: r.dia, generado: new Date(r.created_at).toISOString(), por: r.generated_by, numeros: r.data.numeros,
    alertas_altas: (r.data.alertas as DailyReport["alertas"]).filter((a) => a.severidad === "alta").length,
  }));
}
