import { z } from "zod";
import { freeSelect, readOnly, schemaOf } from "../db";
import { defineTool } from "../types";

const DB = "WEBINARS_DATABASE_URL";

export async function webinarsPersona(email: string) {
  return readOnly(DB, async (q) => {
    const e = email.trim().toLowerCase();
    const leads = await q("select id, full_name, email, phone, created_at from leads where lower(email) = $1", [e]);
    const recorridos = await q(
      `select ll.launch_id, ll.registered_at, ll.register_count, ll.letter, ll.qualified, ll.variant, ll.source, ll.is_paid,
              ll.group_at, ll.applied_at, ll.excluded_reason, ll.tracking
         from lead_launches ll join leads l on l.id = ll.lead_id where lower(l.email) = $1 order by ll.registered_at`, [e]);
    const llamadas = await q(
      `select ll.launch_id, c.provider, c.booked_at, c.scheduled_at, c.status, c.attendance, c.result
         from calls c join lead_launches ll on ll.id = c.lead_launch_id join leads l on l.id = ll.lead_id
        where lower(l.email) = $1 order by c.scheduled_at`, [e]);
    const ventas = await q(
      `select s.id, s.sold_at, s.total_amount, s.payment_type, pr.name as programa, ll.launch_id,
              coalesce((select sum(p.amount) from payments p where p.sale_id = s.id), 0) as cobrado
         from sales s left join programs pr on pr.id = s.program_id left join lead_launches ll on ll.id = s.lead_launch_id
         left join leads l on l.id = s.lead_id
        where lower(l.email) = $1 or lower(s.buyer_email) = $1 order by s.sold_at`, [e]);
    return { encontrado: leads.length + ventas.length > 0, leads, recorridos_por_lanzamiento: recorridos, llamadas, ventas };
  });
}

export const webinarsTools = [
  defineTool({
    name: "webinars_lanzamientos",
    project: "webinars",
    title: "Lanzamientos de webinar",
    kind: "read",
    description:
      "Embudo de cada lanzamiento del panel de webinars (o de uno): registros, calificados, pagos vs orgánicos, grupo, aplicaciones, llamadas, asistencia, ventas, monto vendido y cobrado.",
    input: z.object({ launch_id: z.string().optional() }),
    run: ({ launch_id }) =>
      readOnly(DB, async (q) => {
        const p = [launch_id ?? null];
        const embudo = await q(
          `select la.id, la.name, la.funnel_id, la.class_at, la.is_current, la.cash_goal,
                  count(ll.id) filter (where ll.registered_at is not null and ll.excluded_reason is null)::int as registros,
                  count(ll.id) filter (where ll.qualified and ll.excluded_reason is null)::int as calificados,
                  count(ll.id) filter (where ll.is_paid and ll.excluded_reason is null)::int as registros_pagos,
                  count(ll.id) filter (where ll.group_at is not null)::int as entraron_al_grupo,
                  count(ll.id) filter (where ll.applied_at is not null)::int as aplicaron
             from launches la left join lead_launches ll on ll.launch_id = la.id
            where $1::text is null or la.id = $1 group by la.id order by la.class_at desc nulls last`, p);
        const llamadas = await q(
          `select ll.launch_id, count(*)::int as agendas,
                  count(*) filter (where c.status = 'cancelada')::int as canceladas,
                  count(*) filter (where c.attendance = 'se_presento')::int as se_presentaron,
                  count(*) filter (where c.attendance = 'no_show')::int as no_show,
                  count(*) filter (where c.result = 'cerro')::int as cerraron
             from calls c join lead_launches ll on ll.id = c.lead_launch_id
            where $1::text is null or ll.launch_id = $1 group by 1`, p);
        const ventas = await q(
          `select ll.launch_id, count(distinct s.id)::int as ventas, coalesce(sum(s.total_amount), 0) as monto_vendido,
                  coalesce(sum((select sum(p.amount) from payments p where p.sale_id = s.id)), 0) as cobrado
             from sales s left join lead_launches ll on ll.id = s.lead_launch_id
            where $1::text is null or ll.launch_id = $1 group by 1`, p);
        const fuentes = await q(
          `select launch_id, coalesce(source, '(sin fuente)') as fuente, count(*)::int as registros,
                  count(*) filter (where qualified)::int as calificados
             from lead_launches where registered_at is not null and ($1::text is null or launch_id = $1)
            group by 1, 2 order by 1, 3 desc`, p);
        return { embudo, llamadas, ventas, registros_por_fuente: fuentes };
      }),
  }),

  defineTool({
    name: "webinars_persona",
    project: "webinars",
    title: "Ficha de un lead de webinar",
    kind: "read",
    description: "Recorrido de un email en el panel de webinars: registros por lanzamiento con su fuente y tracking, llamadas, ventas y cobros.",
    input: z.object({ email: z.string().email() }),
    run: ({ email }) => webinarsPersona(email),
  }),

  defineTool({
    name: "webinars_esquema",
    project: "webinars",
    title: "Esquema de la base de webinars",
    kind: "read",
    description: "Tablas del panel de webinars con sus columnas, o el detalle de una. Usar antes de webinars_sql.",
    input: z.object({ tabla: z.string().regex(/^[a-z_][a-z0-9_]*$/).optional() }),
    run: ({ tabla }) => schemaOf(DB, tabla),
  }),

  defineTool({
    name: "webinars_sql",
    project: "webinars",
    title: "Consulta SQL de lectura (webinars)",
    kind: "read",
    description: "Corre un SELECT sobre la base del panel de webinars. Solo lectura, una consulta, máximo 200 filas.",
    input: z.object({ sql: z.string().min(6) }),
    run: ({ sql }) => freeSelect(DB, sql),
  }),
];
