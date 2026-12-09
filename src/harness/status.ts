import { isConfigured, ping } from "./db";
import { eventsPersistent, statsByProject } from "./events";
import { repoPing } from "./adapters/repos";
import { PROJECTS, repoOf } from "./projects";

export interface ProjectStatus {
  id: string;
  name: string;
  summary: string;
  db: { applies: boolean; configured: boolean; ok: boolean; ms: number | null; error: string | null };
  repo: { applies: boolean; name: string | null; ok: boolean; ms: number | null; error: string | null };
  calls_24h: number;
  errors_24h: number;
  avg_ms_24h: number | null;
  last_event_at: string | null;
}

export async function harnessStatus(): Promise<{ projects: ProjectStatus[]; log_persistente: boolean; github_token: boolean }> {
  const stats = await statsByProject().catch(() => []);
  const projects = await Promise.all(
    PROJECTS.map(async (p): Promise<ProjectStatus> => {
      const dbConfigured = Boolean(p.dbEnv && isConfigured(p.dbEnv));
      const [db, repo] = await Promise.all([dbConfigured ? ping(p.dbEnv!) : null, p.repoEnv ? repoPing(p.id) : null]);
      const s = stats.find((x) => x.project === p.id);
      return {
        id: p.id, name: p.name, summary: p.summary,
        db: { applies: Boolean(p.dbEnv), configured: dbConfigured, ok: db?.ok ?? false, ms: db?.ms ?? null, error: db?.error ?? null },
        repo: { applies: Boolean(p.repoEnv), name: repoOf(p), ok: repo?.ok ?? false, ms: repo?.ms ?? null, error: repo?.error ?? null },
        calls_24h: s?.calls_24h ?? 0, errors_24h: s?.errors_24h ?? 0, avg_ms_24h: s?.avg_ms_24h ?? null, last_event_at: s?.last_event_at ?? null,
      };
    }),
  );
  return { projects, log_persistente: eventsPersistent(), github_token: Boolean(process.env.GITHUB_TOKEN) };
}
