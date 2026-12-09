import { pendingCount } from "./approvals";
import { isConfigured, readOnly } from "./db";
import { statsByProject } from "./events";

export type Severity = "alta" | "media" | "baja";

export interface Alert {
  id: string;
  severidad: Severity;
  titulo: string;
  /** Qué hacer con esto. */
  accion: string;
  cantidad: number;
  /** Los casos más urgentes (hasta 15). */
  items: Record<string, unknown>[];
}

const TOP = 15;

/**
 * Reglas de alerta calculadas en el momento sobre Genesis Platform (solo lectura) y el propio harness.
 * Cada regla es una consulta: para agregar una, sumar un bloque acá con su umbral explícito.
 */
export async function computeAlerts(): Promise<{ generado: string; alertas: Alert[]; avisos: string[] }> {
  const alertas: Alert[] = [];
  const avisos: string[] = [];
  const add = (a: Omit<Alert, "cantidad" | "items">, rows: Record<string, unknown>[], sev?: (n: number) => Severity) => {
    if (rows.length) alertas.push({ ...a, severidad: sev ? sev(rows.length) : a.severidad, cantidad: rows.length, items: rows.slice(0, TOP) });
  };

  if (!isConfigured("PLATFORM_DATABASE_URL")) avisos.push("Genesis Platform no está conectada: no se calculan sus alertas.");
  else {
    try {
      await readOnly("PLATFORM_DATABASE_URL", async (q) => {
        add({ id: "cuotas_vencidas", severidad: "alta", titulo: "Cuotas vencidas sin cobrar", accion: "Reclamar el pago o registrar el cobro si ya entró." },
          await q(`select c.full_name as cliente, c.program as programa, p.installment_number as cuota, p.amount as monto, p.currency as moneda,
                          p.due_date as vencio, (current_date - p.due_date) as dias_de_atraso
                     from payments p join clients c on c.id = p.client_id
                    where p.paid_at is null and p.due_date < current_date order by p.due_date`));

        add({ id: "cuotas_por_vencer", severidad: "baja", titulo: "Cuotas que vencen en los próximos 7 días", accion: "Avisarle al cliente antes del vencimiento." },
          await q(`select c.full_name as cliente, p.installment_number as cuota, p.amount as monto, p.currency as moneda, p.due_date as vence
                     from payments p join clients c on c.id = p.client_id
                    where p.paid_at is null and p.due_date between current_date and current_date + 7 order by p.due_date`));

        add({ id: "calificados_sin_contacto", severidad: "alta", titulo: "Leads calificados sin contactar hace más de 24 h (lanzamiento vigente)", accion: "Que el SDR asignado los contacte hoy." },
          await q(`select coalesce(l.full_name, l.email) as lead, ll.launch_id as lanzamiento, ll.optin_at as se_registro,
                          round(extract(epoch from now() - ll.optin_at) / 3600)::int as horas_esperando,
                          (select name from sales_reps r where r.id = l.sdr_id) as sdr
                     from lead_launches ll join launches la on la.id = ll.launch_id join leads l on l.id = ll.lead_id
                    where la.is_current and ll.califica and coalesce(ll.contact_attempts, 0) = 0 and ll.finalized_at is null
                      and ll.optin_at < now() - interval '24 hours' order by ll.optin_at`));

        add({ id: "llamadas_sin_resultado", severidad: "media", titulo: "Llamadas de venta que ya pasaron y no tienen resultado cargado", accion: "Que el closer cargue asistencia y resultado." },
          await q(`select coalesce(l.full_name, l.email) as lead, sc.scheduled_at as era, (select name from sales_reps r where r.id = sc.closer_id) as closer, sc.status as estado
                     from sales_calls sc join lead_launches ll on ll.id = sc.lead_launch_id join leads l on l.id = ll.lead_id
                    where sc.scheduled_at < now() - interval '3 hours' and sc.result is null and sc.status <> 'cancelada' order by sc.scheduled_at`));

        add({ id: "alumnos_inactivos", severidad: "media", titulo: "Alumnos activos que no entran al campus hace 7 días o más", accion: "Escribirles: es la señal más temprana de abandono." },
          await q(`select pr.full_name as alumno, pr.email, c.program as programa, pr.last_seen_at as ultima_actividad,
                          case when pr.last_seen_at is null then null else (current_date - pr.last_seen_at::date) end as dias_sin_entrar
                     from profiles pr join clients c on c.profile_id = pr.id
                    where pr.role = 'member' and pr.active and c.status = 'activo'
                      and (pr.last_seen_at is null or pr.last_seen_at < now() - interval '7 days')
                    order by pr.last_seen_at nulls first`), (n) => (n >= 5 ? "alta" : "media"));

        add({ id: "onboarding_pendiente", severidad: "baja", titulo: "Clientes con más de 3 días sin completar el onboarding", accion: "Recordarles el formulario de onboarding y agendar el kickoff." },
          await q(`select c.full_name as cliente, c.program as programa, c.created_at::date as cliente_desde, (c.profile_id is not null) as tiene_acceso_al_campus
                     from clients c left join onboarding_responses o on o.user_id = c.profile_id
                    where c.status = 'activo' and c.onboarded_at is null and o.completed_at is null and c.created_at < now() - interval '3 days'
                    order by c.created_at desc`));

        add({ id: "tareas_vencidas", severidad: "baja", titulo: "Tareas vencidas sin terminar", accion: "Cerrarlas, reprogramarlas o darlas de baja." },
          await q(`select t.id, t.title as tarea, t.status as estado, t.responsible_name as responsable, t.due_date as vencia, t.launch_id as lanzamiento
                     from tasks t where t.due_date < current_date and t.status <> 'Hecha' order by t.due_date desc`), (n) => (n >= 20 ? "media" : "baja"));
      });
    } catch (e) {
      avisos.push("No se pudieron calcular las alertas de Genesis Platform: " + (e as Error).message);
    }
  }

  try {
    const pendientes = await pendingCount();
    if (pendientes) alertas.push({ id: "aprobaciones_pendientes", severidad: "media", titulo: "Pedidos de cambio esperando aprobación", accion: "Revisarlos en la pestaña Aprobaciones (vencen a las 72 h).", cantidad: pendientes, items: [] });
    const conErrores = (await statsByProject()).filter((s) => s.errors_24h >= 5).map((s) => ({ proyecto: s.project, errores_24h: s.errors_24h, llamadas_24h: s.calls_24h }));
    if (conErrores.length) alertas.push({ id: "errores_del_harness", severidad: "media", titulo: "Tools del harness fallando seguido (5 o más errores en 24 h)", accion: "Mirar los errores en Interacciones.", cantidad: conErrores.length, items: conErrores });
  } catch (e) {
    avisos.push("No se pudo revisar el estado del harness: " + (e as Error).message);
  }

  const order: Record<Severity, number> = { alta: 0, media: 1, baja: 2 };
  alertas.sort((a, b) => order[a.severidad] - order[b.severidad]);
  return { generado: new Date().toISOString(), alertas, avisos };
}
