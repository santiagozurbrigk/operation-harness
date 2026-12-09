import { z } from "zod";
import { freeSelect, readOnly, ro, schemaOf } from "../db";
import { ACTIVITY_TYPES, platformActivity } from "../activity";
import { defineTool } from "../types";

const DB = "PLATFORM_DATABASE_URL";
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato AAAA-MM-DD");

/** Todo lo que el campus y el panel de admin saben de una persona, buscando por email. */
export async function platformPersona(email: string) {
  return readOnly(DB, async (q) => {
    const e = email.trim().toLowerCase();
    const clientes = await q(
      `select c.id, c.full_name, c.email, c.phone, c.program, c.status, c.start_date, c.end_date, c.total_amount,
              c.upsell_amount, c.currency, c.installments_count, c.onboarded_at, c.profile_id,
              (select name from sales_reps r where r.id = c.closer_id) as closer,
              (select name from sales_reps r where r.id = c.sdr_id) as sdr
         from clients c where lower(c.email) = $1`, [e]);
    const pagos = await q(
      `select p.client_id, p.installment_number, p.kind, p.amount, p.currency, p.due_date, p.paid_at, p.method,
              (p.paid_at is null and p.due_date < current_date) as vencida
         from payments p join clients c on c.id = p.client_id
        where lower(c.email) = $1 order by p.due_date nulls last, p.installment_number`, [e]);
    const campus = await q(
      `select pr.id, pr.email, pr.full_name, pr.role, pr.active, pr.last_seen_at, pr.created_at,
              (select count(*)::int from lesson_progress lp join lessons l on l.id = lp.lesson_id
                where lp.user_id = pr.id and lp.completed and l.published) as lecciones_completadas,
              (select count(*)::int from lessons l where l.published) as lecciones_publicadas,
              (select max(lp.last_watched_at) from lesson_progress lp where lp.user_id = pr.id) as ultima_leccion_vista,
              (select o.completed_at from onboarding_responses o where o.user_id = pr.id) as onboarding_completado
         from profiles pr
        where lower(pr.email) = $1
           or pr.id in (select profile_id from clients where lower(email) = $1 and profile_id is not null)`, [e]);
    const leads = await q(
      `select l.id, l.full_name, l.email, l.phone, l.instagram, l.created_at,
              (select name from sales_reps r where r.id = l.sdr_id) as sdr
         from leads l where lower(l.email) = $1`, [e]);
    const recorridos = await q(
      `select ll.id, ll.launch_id, ll.optin_at, ll.source, ll.variant, ll.landing, ll.segment, ll.califica, ll.stage,
              ll.applied_at, ll.agendo, ll.finalized_reason, ll.tracking
         from lead_launches ll join leads l on l.id = ll.lead_id
        where lower(l.email) = $1 order by ll.optin_at`, [e]);
    const llamadas = await q(
      `select sc.id, ll.launch_id, sc.scheduled_at, sc.status, sc.attendance, sc.result, sc.program,
              sc.amount_total, sc.amount_collected, sc.currency, sc.closed_at,
              (select name from sales_reps r where r.id = sc.closer_id) as closer
         from sales_calls sc join lead_launches ll on ll.id = sc.lead_launch_id join leads l on l.id = ll.lead_id
        where lower(l.email) = $1 order by sc.scheduled_at`, [e]);
    return {
      encontrado: clientes.length + campus.length + leads.length > 0,
      clientes, pagos, campus, leads, recorridos_por_lanzamiento: recorridos, llamadas_de_venta: llamadas,
    };
  });
}

export const platformTools = [
  defineTool({
    name: "platform_resumen_negocio",
    project: "platform",
    title: "Resumen del negocio",
    kind: "read",
    description:
      "Foto del negocio en un rango de fechas (por defecto, el mes en curso): clientes por programa y estado, cobrado, cuotas vencidas y próximas, leads nuevos, llamadas y ventas cerradas. Montos en la moneda de cada pago (USD salvo excepción).",
    input: z.object({ desde: fecha.optional(), hasta: fecha.optional() }),
    run: ({ desde, hasta }) =>
      readOnly(DB, async (q) => {
        const [r] = await q(
          `select coalesce($1::date, date_trunc('month', current_date)::date)::text as desde,
                  coalesce($2::date, current_date)::text as hasta`, [desde ?? null, hasta ?? null]);
        const p = [r.desde, r.hasta];
        const clientes = await q(
          `select program as programa, status as estado, count(*)::int as clientes, sum(total_amount) as contratado
             from clients group by 1, 2 order by 1, 2`);
        const [cobros] = await q(
          `select coalesce(sum(amount) filter (where paid_at between $1::date and $2::date), 0) as cobrado_en_rango,
                  count(*) filter (where paid_at between $1::date and $2::date)::int as pagos_en_rango,
                  coalesce(sum(amount) filter (where paid_at is null and due_date < current_date), 0) as vencido_sin_cobrar,
                  count(*) filter (where paid_at is null and due_date < current_date)::int as cuotas_vencidas,
                  coalesce(sum(amount) filter (where paid_at is null and due_date between current_date and current_date + 30), 0) as a_cobrar_proximos_30_dias
             from payments`, p);
        const [leads] = await q(
          `select count(*)::int as registros, count(*) filter (where califica)::int as califican,
                  count(*) filter (where applied_at is not null)::int as aplicaron
             from lead_launches where optin_at::date between $1::date and $2::date`, p);
        const [ventas] = await q(
          `select count(*) filter (where scheduled_at::date between $1::date and $2::date)::int as llamadas_agendadas,
                  count(*) filter (where scheduled_at::date between $1::date and $2::date and attendance is not null)::int as llamadas_con_asistencia_cargada,
                  count(*) filter (where result = 'cerro' and closed_at::date between $1::date and $2::date)::int as ventas_cerradas,
                  coalesce(sum(amount_total) filter (where result = 'cerro' and closed_at::date between $1::date and $2::date), 0) as monto_vendido,
                  coalesce(sum(amount_collected) filter (where result = 'cerro' and closed_at::date between $1::date and $2::date), 0) as cobrado_en_el_cierre
             from sales_calls`, p);
        return { rango: r, clientes_por_programa: clientes, cobros, leads, ventas };
      }),
  }),

  defineTool({
    name: "platform_buscar_persona",
    project: "platform",
    title: "Buscar persona",
    kind: "read",
    description:
      "Busca por nombre, email o teléfono en leads, clientes y usuarios del campus. Devuelve coincidencias con su tipo; para el detalle completo usar platform_persona o cliente_360 con el email.",
    input: z.object({ q: z.string().min(2).describe("Parte del nombre, email o teléfono") }),
    run: ({ q: term }) =>
      ro(
        DB,
        `select * from (
           select 'cliente' as tipo, id::text, full_name as nombre, email, phone as telefono, program || ' · ' || status as detalle, created_at from clients
           union all
           select 'lead', id::text, full_name, email, phone, null, created_at from leads
           union all
           select 'usuario_campus', id::text, full_name, email, null, role, created_at from profiles
         ) t
         where nombre ilike '%' || $1 || '%' or email ilike '%' || $1 || '%' or telefono ilike '%' || $1 || '%'
         order by created_at desc limit 50`,
        [term.trim()],
      ),
  }),

  defineTool({
    name: "platform_persona",
    project: "platform",
    title: "Ficha de una persona",
    kind: "read",
    description:
      "Todo lo que Genesis Platform sabe de un email: ficha de cliente, plan de cuotas y pagos, usuario del campus con su avance, lead, recorrido por cada lanzamiento y llamadas de venta.",
    input: z.object({ email: z.string().email() }),
    run: ({ email }) => platformPersona(email),
  }),

  defineTool({
    name: "platform_lanzamientos",
    project: "platform",
    title: "Lanzamientos y su embudo",
    kind: "read",
    description:
      "Embudo de cada lanzamiento (o de uno): registros, calificados, aplicaciones, etapas del CRM, llamadas, ventas y cobrado en el cierre, con la meta de cash.",
    input: z.object({ launch_id: z.string().optional().describe("Ej.: clase-15-12. Sin valor: todos.") }),
    run: ({ launch_id }) =>
      readOnly(DB, async (q) => {
        const p = [launch_id ?? null];
        const lanzamientos = await q(
          `select la.id, la.name, la.funnel_id, la.starts_at, la.is_current, la.sales_close_at, la.cash_goal,
                  count(ll.id)::int as registros,
                  count(ll.id) filter (where ll.califica)::int as califican,
                  count(ll.id) filter (where ll.toco_grupo)::int as tocaron_grupo,
                  count(ll.id) filter (where ll.applied_at is not null)::int as aplicaron,
                  count(ll.id) filter (where ll.agendo)::int as agendaron
             from launches la left join lead_launches ll on ll.launch_id = la.id
            where $1::text is null or la.id = $1
            group by la.id order by la.starts_at desc nulls last`, p);
        const etapas = await q(
          `select launch_id, stage as etapa, count(*)::int as leads from lead_launches
            where $1::text is null or launch_id = $1 group by 1, 2 order by 1, 3 desc`, p);
        const llamadas = await q(
          `select ll.launch_id, count(*)::int as llamadas,
                  count(*) filter (where sc.status = 'realizada')::int as realizadas,
                  count(*) filter (where sc.result = 'cerro')::int as ventas,
                  coalesce(sum(sc.amount_total) filter (where sc.result = 'cerro'), 0) as monto_vendido,
                  coalesce(sum(sc.amount_collected) filter (where sc.result = 'cerro'), 0) as cobrado_en_el_cierre
             from sales_calls sc join lead_launches ll on ll.id = sc.lead_launch_id
            where $1::text is null or ll.launch_id = $1 group by 1`, p);
        const fuentes = await q(
          `select launch_id, coalesce(source, '(sin fuente)') as fuente, count(*)::int as registros,
                  count(*) filter (where califica)::int as califican
             from lead_launches where $1::text is null or launch_id = $1 group by 1, 2 order by 1, 3 desc`, p);
        return { lanzamientos, etapas_crm: etapas, llamadas_y_ventas: llamadas, registros_por_fuente: fuentes };
      }),
  }),

  defineTool({
    name: "platform_actividad",
    project: "platform",
    title: "Actividad reciente del negocio",
    kind: "read",
    description:
      "Línea de tiempo de lo que pasó en Genesis Platform en las últimas horas: registros y movimientos de leads (optin, grupo, contacto del SDR, aplicación, agenda, resultado), pagos cobrados, clientes nuevos, usuarios nuevos del campus, formularios y onboarding enviados, y cambios en tareas.",
    input: z.object({
      horas: z.number().int().min(1).max(24 * 30).optional().describe("Ventana hacia atrás. Por defecto 24."),
      tipo: z.enum(ACTIVITY_TYPES).optional().describe("Filtra por familia de evento"),
      limite: z.number().int().min(1).max(500).optional(),
    }),
    run: ({ horas, tipo, limite }) => platformActivity({ horas, tipo, limite }),
  }),

  defineTool({
    name: "platform_alumnos",
    project: "platform",
    title: "Avance de los alumnos",
    kind: "read",
    description:
      "Alumnos del campus con su avance (lecciones completadas sobre publicadas), última actividad, onboarding y programa. Sirve para detectar alumnos inactivos o trabados.",
    input: z.object({ inactivos_dias: z.number().int().min(1).optional().describe("Solo los que no entran hace N días o más") }),
    run: ({ inactivos_dias }) =>
      ro(
        DB,
        `select pr.full_name as nombre, pr.email, pr.active as activo, pr.last_seen_at as ultima_actividad,
                c.program as programa, c.status as estado_cliente, c.start_date,
                (select count(*)::int from lesson_progress lp join lessons l on l.id = lp.lesson_id
                  where lp.user_id = pr.id and lp.completed and l.published) as lecciones_completadas,
                (select count(*)::int from lessons l where l.published) as lecciones_publicadas,
                (select o.completed_at from onboarding_responses o where o.user_id = pr.id) as onboarding_completado
           from profiles pr left join clients c on c.profile_id = pr.id
          where pr.role = 'member'
            and ($1::int is null or pr.last_seen_at is null or pr.last_seen_at < now() - make_interval(days => $1))
          order by pr.last_seen_at desc nulls last`,
        [inactivos_dias ?? null],
      ),
  }),

  defineTool({
    name: "platform_sops",
    project: "platform",
    title: "SOPs del negocio",
    kind: "read",
    description: "Lista los SOPs cargados en el panel (filtrables por texto o área) o devuelve uno completo por id.",
    input: z.object({ q: z.string().optional(), id: z.string().uuid().optional() }),
    run: ({ q: term, id }) =>
      id
        ? ro(DB, "select * from sops where id = $1", [id])
        : ro(
            DB,
            `select id, title, area, description, url, audience, published, updated_at, length(body) as largo_del_texto
               from sops
              where $1::text is null or title ilike '%'||$1||'%' or area ilike '%'||$1||'%' or description ilike '%'||$1||'%' or body ilike '%'||$1||'%'
              order by area, position`,
            [term?.trim() || null],
          ),
  }),

  defineTool({
    name: "platform_esquema",
    project: "platform",
    title: "Esquema de la base",
    kind: "read",
    description: "Tablas de Genesis Platform con sus columnas y comentarios, o el detalle de una tabla. Usar antes de platform_sql.",
    input: z.object({ tabla: z.string().regex(/^[a-z_][a-z0-9_]*$/).optional() }),
    run: ({ tabla }) => schemaOf(DB, tabla),
  }),

  defineTool({
    name: "platform_sql",
    project: "platform",
    title: "Consulta SQL de lectura",
    kind: "read",
    description:
      "Corre un SELECT sobre la base de Genesis Platform (Postgres, esquema public). Solo lectura, una consulta, máximo 200 filas. Para preguntas que las otras tools no cubren.",
    input: z.object({ sql: z.string().min(6) }),
    run: ({ sql }) => freeSelect(DB, sql),
  }),
];
