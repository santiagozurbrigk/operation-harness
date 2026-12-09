import { ro } from "./db";

export const ACTIVITY_TYPES = ["lead", "pago", "cliente", "campus", "formulario", "tarea"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface ActivityRow {
  at: string;
  tipo: ActivityType;
  evento: string;
  titulo: string;
  detalle: string | null;
  quien: string | null;
  lanzamiento: string | null;
}

/**
 * Actividad del negocio leída de las tablas que Genesis Platform ya escribe (solo lectura):
 * no hace falta que la plataforma avise nada al harness.
 */
export async function platformActivity(o: { horas?: number; tipo?: ActivityType; limite?: number } = {}): Promise<ActivityRow[]> {
  const rows = await ro(
    "PLATFORM_DATABASE_URL",
    `with v as (select now() - make_interval(hours => $1::int) as desde)
     select * from (
       select le.created_at as at, 'lead' as tipo, le.kind as evento,
              coalesce(l.full_name, l.email, 'Lead') as titulo, le.summary as detalle,
              le.created_by_name as quien, le.launch_id as lanzamiento
         from lead_events le left join leads l on l.id = le.lead_id, v where le.created_at >= v.desde
       union all
       select case when (p.created_at at time zone 'America/Argentina/Buenos_Aires')::date = p.paid_at then p.created_at
                   else (p.paid_at + time '12:00') at time zone 'America/Argentina/Buenos_Aires' end, 'pago', 'cobro', c.full_name,
              p.amount::text || ' ' || p.currency || coalesce(' · ' || p.method, '') || coalesce(' · cuota ' || p.installment_number, ''), null, null
         from payments p join clients c on c.id = p.client_id, v where p.paid_at >= (v.desde at time zone 'America/Argentina/Buenos_Aires')::date
       union all
       select c.created_at, 'cliente', 'cliente_nuevo', c.full_name,
              c.program || ' · ' || c.total_amount::text || ' ' || c.currency, null, null
         from clients c, v where c.created_at >= v.desde
       union all
       select pr.created_at, 'campus', 'usuario_nuevo', coalesce(pr.full_name, pr.email), pr.role, null, null
         from profiles pr, v where pr.created_at >= v.desde
       union all
       select o.completed_at, 'formulario', 'onboarding_enviado', coalesce(pr.full_name, pr.email), null, null, null
         from onboarding_responses o join profiles pr on pr.id = o.user_id, v where o.completed_at >= v.desde
       union all
       select fr.submitted_at, 'formulario', 'pre_clase', coalesce(fr.respondent_name, fr.respondent_email),
              concat_ws(' · ', fr.program, fr.coach, fr.call_date::text), null, null
         from form_responses fr, v where fr.submitted_at >= v.desde
       union all
       select te.created_at, 'tarea', coalesce(te.field, 'cambio'), coalesce(t.title, te.task_id), te.what, te.author_name, t.launch_id
         from task_events te left join tasks t on t.id = te.task_id, v where te.created_at >= v.desde
     ) a
     where ($2::text is null or a.tipo = $2) and a.at >= (select desde from v) and a.at <= now() + interval '1 day'
     order by a.at desc limit $3`,
    [o.horas ?? 24, o.tipo ?? null, Math.min(o.limite ?? 200, 500)],
  );
  return rows.map((r) => ({ ...(r as unknown as ActivityRow), at: new Date(r.at as string).toISOString() }));
}
