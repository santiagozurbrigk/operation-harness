import type { ProjectId } from "./types";

export interface ProjectInfo {
  id: ProjectId;
  name: string;
  summary: string;
  /** Variable de entorno con la conexión Postgres de solo lectura (si el proyecto tiene base). */
  dbEnv?: string;
  /** Variable de entorno con el repo de GitHub «owner/name», y su valor por defecto. */
  repoEnv?: string;
  repoDefault?: string;
}

export const PROJECTS: ProjectInfo[] = [
  {
    id: "platform",
    name: "Genesis Platform",
    summary: "Campus de alumnos, CRM de leads y ventas, clientes y pagos, finanzas, SOPs, tareas y funnels.",
    dbEnv: "PLATFORM_DATABASE_URL",
    repoEnv: "PLATFORM_REPO",
    repoDefault: "genesisosecom-cmyk/genesis-platform",
  },
  {
    id: "webinars",
    name: "Webinar System",
    summary: "Panel de tracking de webinars: registros, agendas, ventas y cobros por lanzamiento, anuncio y landing.",
    dbEnv: "WEBINARS_DATABASE_URL",
    repoEnv: "WEBINARS_REPO",
    repoDefault: "santiagozurbrigk/webinar-system",
  },
  {
    id: "agency",
    name: "Agency",
    summary: "Conocimiento del negocio en archivos: bases, SOPs, lanzamientos, landings, ventas, investigación y agentes.",
    repoEnv: "AGENCY_REPO",
    repoDefault: "santiagozurbrigk/agency",
  },
  {
    id: "cerebro",
    name: "Cerebro Genesis",
    summary: "Cerebro de ecommerce y suscripciones.",
    dbEnv: "CEREBRO_DATABASE_URL",
    repoEnv: "CEREBRO_REPO",
    repoDefault: "manudomzz/cerebro-genesis",
  },
];

export function getProject(id: string): ProjectInfo {
  const p = PROJECTS.find((x) => x.id === id);
  if (!p) throw new Error(`Proyecto desconocido: ${id}. Opciones: ${PROJECTS.map((x) => x.id).join(", ")}`);
  return p;
}

export function repoOf(p: ProjectInfo): string | null {
  if (!p.repoEnv) return null;
  return process.env[p.repoEnv] || p.repoDefault || null;
}
