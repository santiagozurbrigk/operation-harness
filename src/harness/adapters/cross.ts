import { z } from "zod";
import { isConfigured, NotConfiguredError } from "../db";
import { CONTEXT_IDS, readContext } from "../context";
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
