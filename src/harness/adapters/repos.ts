import { z } from "zod";
import { getProject, PROJECTS, repoOf } from "../projects";
import { defineTool } from "../types";

const api = () => process.env.GITHUB_API_URL || "https://api.github.com";
const TEXT_EXT = /\.(md|mdx|txt|json|ts|tsx|js|jsx|mjs|cjs|sql|html|css|yml|yaml|toml|csv|sh|py)$/i;
const MAX_FILE = 120_000;
const TREE_TTL = 5 * 60_000;

const proyecto = z.enum(PROJECTS.filter((p) => p.repoEnv).map((p) => p.id) as [string, ...string[]]);
const treeCache = new Map<string, { at: number; files: { path: string; size: number }[]; sha: string }>();

export async function gh(path: string, accept = "application/vnd.github+json"): Promise<Response> {
  const headers: Record<string, string> = { accept, "user-agent": "genesis-harness", "x-github-api-version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(api() + path, { headers, cache: "no-store" });
  if (!res.ok) {
    const hint =
      res.status === 404 ? " (el repo o la ruta no existe, o GITHUB_TOKEN no tiene acceso)"
      : res.status === 403 || res.status === 429 ? " (límite de GitHub: configurá GITHUB_TOKEN)"
      : res.status === 401 ? " (GITHUB_TOKEN inválido o vencido)" : "";
    throw new Error(`GitHub respondió ${res.status}${hint}`);
  }
  return res;
}

export function repoFor(id: string): string {
  const repo = repoOf(getProject(id));
  if (!repo) throw new Error(`El proyecto ${id} no tiene repo configurado.`);
  return repo;
}

async function tree(id: string) {
  const repo = repoFor(id);
  const hit = treeCache.get(repo);
  if (hit && Date.now() - hit.at < TREE_TTL) return hit;
  const data = (await (await gh(`/repos/${repo}/git/trees/HEAD?recursive=1`)).json()) as {
    sha: string; truncated: boolean; tree: { path: string; type: string; size?: number }[];
  };
  const entry = { at: Date.now(), sha: data.sha, files: data.tree.filter((t) => t.type === "blob").map((t) => ({ path: t.path, size: t.size ?? 0 })) };
  treeCache.set(repo, entry);
  return entry;
}

export async function repoPing(id: string): Promise<{ ok: boolean; ms: number; repo: string | null; error?: string }> {
  const t = Date.now();
  const repo = repoOf(getProject(id));
  if (!repo) return { ok: false, ms: 0, repo: null, error: "Sin repo" };
  try {
    await gh(`/repos/${repo}`);
    return { ok: true, ms: Date.now() - t, repo };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, repo, error: (e as Error).message };
  }
}

export const repoTools = [
  defineTool({
    name: "repo_cambios",
    project: "harness",
    title: "Cambios y deploys de un proyecto",
    kind: "read",
    description:
      "Qué se modificó en un proyecto: últimos commits de la rama principal, pull requests recientes y deploys con su estado (los que Vercel informa a GitHub). Usar para saber qué cambió, quién lo hizo y si está desplegado.",
    input: z.object({ proyecto }),
    run: async ({ proyecto: id }) => (await import("../changes")).repoChanges(id),
  }),

  defineTool({
    name: "repo_listar",
    project: "harness",
    title: "Listar archivos de un proyecto",
    kind: "read",
    description:
      "Lista los archivos del repo de un proyecto (platform, webinars, agency, cerebro), opcionalmente dentro de una carpeta. En agency están las bases, SOPs, lanzamientos, landings y material de ventas.",
    input: z.object({
      proyecto,
      carpeta: z.string().optional().describe("Ej.: agentes/mi-negocio/lanzamientos"),
      profundidad: z.number().int().min(1).max(10).optional().describe("Niveles debajo de la carpeta. Por defecto 2."),
    }),
    run: async ({ proyecto: id, carpeta, profundidad }) => {
      const base = (carpeta ?? "").replace(/^\/+|\/+$/g, "");
      const depth = profundidad ?? 2;
      const { files } = await tree(id);
      const inside = files.filter((f) => !base || f.path.startsWith(base + "/"));
      const dirs = new Map<string, number>();
      const shown: { ruta: string; bytes: number }[] = [];
      for (const f of inside) {
        const rel = base ? f.path.slice(base.length + 1) : f.path;
        const parts = rel.split("/");
        if (parts.length <= depth) shown.push({ ruta: f.path, bytes: f.size });
        else {
          const d = (base ? base + "/" : "") + parts.slice(0, depth).join("/");
          dirs.set(d, (dirs.get(d) ?? 0) + 1);
        }
      }
      return {
        repo: repoFor(id), carpeta: base || "/", archivos_totales: inside.length,
        archivos: shown.slice(0, 400),
        carpetas_mas_profundas: [...dirs].map(([ruta, archivos]) => ({ ruta, archivos })),
      };
    },
  }),

  defineTool({
    name: "repo_leer",
    project: "harness",
    title: "Leer un archivo de un proyecto",
    kind: "read",
    description: "Devuelve el contenido de un archivo de texto del repo de un proyecto (hasta 120 KB; con «desde» se sigue leyendo).",
    input: z.object({ proyecto, ruta: z.string().min(1), desde: z.number().int().min(0).optional() }),
    run: async ({ proyecto: id, ruta, desde }) => {
      const path = ruta.replace(/^\/+/, "");
      if (path.split("/").includes("..")) throw new Error("Ruta inválida.");
      if (!TEXT_EXT.test(path)) throw new Error("Solo se leen archivos de texto (md, txt, json, código, html, sql…).");
      const res = await gh(`/repos/${repoFor(id)}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, "application/vnd.github.raw+json");
      const text = await res.text();
      const start = desde ?? 0;
      return {
        repo: repoFor(id), ruta: path, caracteres_totales: text.length, desde: start,
        contenido: text.slice(start, start + MAX_FILE),
        sigue: start + MAX_FILE < text.length ? start + MAX_FILE : null,
      };
    },
  }),

  defineTool({
    name: "repo_buscar",
    project: "harness",
    title: "Buscar en los repos",
    kind: "read",
    description:
      "Busca un texto en los nombres de archivo de un proyecto y, si hay GITHUB_TOKEN, también dentro del contenido (búsqueda de código de GitHub, rama principal).",
    input: z.object({ proyecto, q: z.string().min(2) }),
    run: async ({ proyecto: id, q }) => {
      const repo = repoFor(id);
      const needle = q.toLowerCase();
      const { files } = await tree(id);
      const por_nombre = files.filter((f) => f.path.toLowerCase().includes(needle)).slice(0, 50).map((f) => f.path);
      let por_contenido: { ruta: string; fragmentos: string[] }[] | string = "Sin GITHUB_TOKEN no se puede buscar dentro del contenido.";
      if (process.env.GITHUB_TOKEN) {
        try {
          const res = await gh(`/search/code?per_page=30&q=${encodeURIComponent(`${q} repo:${repo}`)}`, "application/vnd.github.text-match+json");
          const data = (await res.json()) as { items: { path: string; text_matches?: { fragment: string }[] }[] };
          por_contenido = data.items.map((i) => ({ ruta: i.path, fragmentos: (i.text_matches ?? []).map((m) => m.fragment.slice(0, 300)) }));
        } catch (e) {
          por_contenido = "La búsqueda de contenido falló: " + (e as Error).message;
        }
      }
      return { repo, por_nombre, por_contenido };
    },
  }),
];
