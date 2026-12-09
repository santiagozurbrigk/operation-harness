import { z } from "zod";
import { isConfigured, NotConfiguredError } from "../db";
import { CONTEXT_IDS, readContext } from "../context";
import { getApproval, listApprovals } from "../approvals";
import { computeAlerts } from "../alerts";
import { buildReport, getReport, todayAR } from "../report";
import { harnessStatus } from "../status";
import { defineTool } from "../types";
import { platformPersona } from "./platform";
import { webinarsPersona } from "./webinars";

async function section<T>(fn: () => Promise<T>) {
  try {
    return { conectado: true as const, datos: await fn() };
  } catch (e) {
    if (e instanceof NotConfiguredError) return { conectado: false as const, motivo: e.message };
    return { conectado: true as const, error: (e as Error).message };
  }
}

export const crossTools = [
  defineTool({
    name: "cliente_360",
    project: "harness",
    title: "Cliente 360",
    kind: "read",
    description:
      "Cruza todos los proyectos por email: en Genesis Platform (cliente, pagos, campus, lead, llamadas), en el panel de webinars (registros, fuente, ventas) y en Cerebro Genesis (suscripciones, cuando esté conectado). Es la primera tool a usar para cualquier pregunta sobre una persona.",
    input: z.object({ email: z.string().email() }),
    run: async ({ email }) => {
      const [platform, webinars] = await Promise.all([
        section(() => platformPersona(email)),
        section(() => webinarsPersona(email)),
      ]);
      const cerebro = isConfigured("CEREBRO_DATABASE_URL")
        ? { conectado: true as const, error: "La base está configurada pero el adapter de Cerebro todavía no tiene tools: usar repo_leer con proyecto=cerebro." }
        : { conectado: false as const, motivo: "Cerebro Genesis todavía no está conectado al harness." };
      return { email: email.trim().toLowerCase(), platform, webinars, cerebro };
    },
  }),

  defineTool({
    name: "harness_estado",
    project: "harness",
    title: "Estado del harness",
    kind: "read",
    description: "Qué proyectos están conectados (base y repo), su latencia, y llamadas y errores de las últimas 24 horas.",
    input: z.object({}),
    run: () => harnessStatus(),
  }),

  defineTool({
    name: "harness_alertas",
    project: "harness",
    title: "Alertas del negocio",
    kind: "read",
    description:
      "Lo que necesita atención ahora, ordenado por severidad: cuotas vencidas y por vencer, leads calificados sin contactar, llamadas sin resultado, alumnos inactivos (riesgo de abandono), onboarding pendiente, tareas vencidas, y pedidos de cambio sin aprobar. Cada alerta trae los casos concretos y qué hacer.",
    input: z.object({}),
    run: () => computeAlerts(),
  }),

  defineTool({
    name: "harness_reporte",
    project: "harness",
    title: "Reporte diario",
    kind: "read",
    description:
      "Reporte de un día (calendario de Argentina): registros, calificados, contactos del SDR, aplicaciones, agendas, ventas, cobrado y clientes nuevos, comparado con el día anterior, más el avance de los lanzamientos vigentes contra su meta y las alertas. Sin fecha: hoy hasta ahora. Los días cerrados se guardan solos cada mañana.",
    input: z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("AAAA-MM-DD") }),
    run: async ({ dia }) => {
      const day = dia ?? todayAR();
      if (day > todayAR()) throw new Error("Ese día todavía no llegó.");
      return (day < todayAR() && (await getReport(day))) || buildReport(day);
    },
  }),

  defineTool({
    name: "harness_aprobacion",
    project: "harness",
    title: "Estado de un pedido de cambio",
    kind: "read",
    description:
      "Consulta un pedido de escritura por su pedido_id: si sigue pendiente, fue aprobado y aplicado (con el resultado), falló o fue rechazado (con el motivo). Sin id, lista los últimos pedidos.",
    input: z.object({ pedido_id: z.string().uuid().optional() }),
    run: async ({ pedido_id }) => {
      const view = (a: NonNullable<Awaited<ReturnType<typeof getApproval>>>) => ({
        pedido_id: a.id, tool: a.tool, estado: a.status === "pending" && a.expires_at <= new Date().toISOString() ? "vencido" : a.status,
        pedido_por: a.actor, creado: a.created_at, vence: a.expires_at, decidido_por: a.decided_by, decidido: a.decided_at,
        nota: a.decision_note, vista_previa: a.preview?.titulo ?? null, resultado: a.result, error: a.error,
      });
      if (pedido_id) {
        const a = await getApproval(pedido_id);
        if (!a) throw new Error("No existe un pedido con ese id.");
        return view(a);
      }
      return (await listApprovals({ limit: 20 })).map(view);
    },
  }),

  defineTool({
    name: "harness_contexto",
    project: "harness",
    title: "Contexto de un proyecto",
    kind: "read",
    description:
      "Devuelve el contexto escrito de un proyecto: qué es, sus entidades, cómo se relaciona con los demás y qué tools usar. Con «general» devuelve el mapa de todo el negocio. Leerlo antes de trabajar con un proyecto que no se conoce.",
    input: z.object({ proyecto: z.enum(CONTEXT_IDS as [string, ...string[]]) }),
    run: async ({ proyecto }) => ({ proyecto, contexto: await readContext(proyecto) }),
  }),
];
