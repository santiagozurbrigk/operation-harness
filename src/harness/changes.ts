import { gh, repoFor } from "./adapters/repos";

export interface RepoChanges {
  repo: string;
  commits: { sha: string; mensaje: string; autor: string; fecha: string; url: string }[];
  pull_requests: { numero: number; titulo: string; estado: "abierto" | "mergeado" | "cerrado" | "borrador"; autor: string; actualizado: string; url: string }[];
  deploys: { entorno: string; sha: string; estado: string; fecha: string; url: string | null }[];
  avisos: string[];
}

const TTL = 5 * 60_000;
const cache = new Map<string, { at: number; data: RepoChanges }>();

async function part<T>(avisos: string[], what: string, fn: () => Promise<T>, empty: T): Promise<T> {
  try { return await fn(); } catch (e) { avisos.push(`${what}: ${(e as Error).message}`); return empty; }
}

/** Commits, PRs y deploys recientes de un proyecto, leídos de GitHub (Vercel informa ahí sus deploys). */
export async function repoChanges(id: string): Promise<RepoChanges> {
  const repo = repoFor(id);
  const hit = cache.get(repo);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const avisos: string[] = [];

  const commits = await part(avisos, "commits", async () => {
    const data = (await (await gh(`/repos/${repo}/commits?per_page=15`)).json()) as any[];
    return data.map((c) => ({
      sha: String(c.sha).slice(0, 7), mensaje: String(c.commit?.message ?? "").split("\n")[0].slice(0, 160),
      autor: c.author?.login ?? c.commit?.author?.name ?? "?", fecha: c.commit?.author?.date, url: c.html_url,
    }));
  }, []);

  const pull_requests = await part(avisos, "pull requests", async () => {
    const data = (await (await gh(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=10`)).json()) as any[];
    return data.map((p) => ({
      numero: p.number, titulo: String(p.title).slice(0, 160),
      estado: (p.merged_at ? "mergeado" : p.state === "closed" ? "cerrado" : p.draft ? "borrador" : "abierto") as RepoChanges["pull_requests"][number]["estado"],
      autor: p.user?.login ?? "?", actualizado: p.updated_at, url: p.html_url,
    }));
  }, []);

  const deploys = await part(avisos, "deploys", async () => {
    const data = (await (await gh(`/repos/${repo}/deployments?per_page=6`)).json()) as any[];
    return Promise.all(data.map(async (d, i) => {
      // El estado es un pedido aparte: solo para los tres más nuevos.
      let estado = "desconocido", url: string | null = null;
      if (i < 3) {
        try {
          const st = (await (await gh(`/repos/${repo}/deployments/${d.id}/statuses?per_page=1`)).json()) as any[];
          if (st[0]) { estado = st[0].state; url = st[0].environment_url || st[0].target_url || null; }
        } catch { /* queda desconocido */ }
      }
      return { entorno: d.environment, sha: String(d.sha).slice(0, 7), estado, fecha: d.created_at, url };
    }));
  }, []);

  const data = { repo, commits, pull_requests, deploys, avisos };
  if (!avisos.length) cache.set(repo, { at: Date.now(), data });
  return data;
}

export function _clearChangesCache() { cache.clear(); }
