import { randomUUID } from "node:crypto";
import { getPool, isConfigured } from "./db";
import type { HarnessEvent } from "./types";

const ENV = "HARNESS_DATABASE_URL";
const MAX_JSON = 60_000;
const MEMORY_MAX = 500;

const g = globalThis as unknown as { __harnessMem?: HarnessEvent[] };
const memory: HarnessEvent[] = (g.__harnessMem ??= []);

/** Sin base propia el log vive en memoria: sirve para desarrollo, se pierde en cada deploy. */
export function eventsPersistent(): boolean {
  return isConfigured(ENV);
}

/** Recorta payloads enormes para que el log no crezca sin límite. */
export function clip(value: unknown): unknown {
  if (value === undefined) return null;
  const s = JSON.stringify(value);
  if (s === undefined) return null;
  if (s.length <= MAX_JSON) return JSON.parse(s);
  return { _recortado: true, _bytes: s.length, vista_previa: s.slice(0, 4000) };
}

export async function recordEvent(e: Omit<HarnessEvent, "id" | "created_at">): Promise<HarnessEvent> {
  const ev: HarnessEvent = { ...e, id: randomUUID(), created_at: new Date().toISOString(), input: clip(e.input), output: clip(e.output) };
  if (!eventsPersistent()) {
    memory.unshift(ev);
    memory.length = Math.min(memory.length, MEMORY_MAX);
    return ev;
  }
  try {
    await getPool(ENV).query(
      `insert into public.harness_events (id, created_at, source, project, actor, tool, kind, status, duration_ms, input, output, error)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [ev.id, ev.created_at, ev.source, ev.project, ev.actor, ev.tool, ev.kind, ev.status, ev.duration_ms,
       JSON.stringify(ev.input), JSON.stringify(ev.output), ev.error],
    );
  } catch (err) {
    // El log nunca debe tirar abajo la llamada; queda en memoria y en la consola.
    console.error("[harness] no se pudo guardar el evento:", (err as Error).message);
    memory.unshift(ev);
    memory.length = Math.min(memory.length, MEMORY_MAX);
  }
  return ev;
}

export interface EventFilter {
  project?: string;
  status?: string;
  tool?: string;
  limit?: number;
  before?: string;
}

const LIST_COLS = "id, created_at, source, project, actor, tool, kind, status, duration_ms, error";

export async function listEvents(f: EventFilter = {}): Promise<HarnessEvent[]> {
  const limit = Math.min(Math.max(f.limit ?? 100, 1), 500);
  if (!eventsPersistent()) {
    return memory
      .filter((e) => (!f.project || e.project === f.project) && (!f.status || e.status === f.status) &&
        (!f.tool || e.tool.includes(f.tool)) && (!f.before || e.created_at < f.before))
      .slice(0, limit)
      .map((e) => ({ ...e, input: null, output: null }));
  }
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
  if (f.project) add("project = ?", f.project);
  if (f.status) add("status = ?", f.status);
  if (f.tool) add("tool ilike '%' || ? || '%'", f.tool);
  if (f.before) add("created_at < ?", f.before);
  params.push(limit);
  const { rows } = await getPool(ENV).query(
    `select ${LIST_COLS}, null as input, null as output from public.harness_events
      ${where.length ? "where " + where.join(" and ") : ""}
      order by created_at desc limit $${params.length}`,
    params,
  );
  return rows.map(normalize);
}

export async function getEvent(id: string): Promise<HarnessEvent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!eventsPersistent()) return memory.find((e) => e.id === id) ?? null;
  const { rows } = await getPool(ENV).query("select * from public.harness_events where id = $1", [id]);
  return rows[0] ? normalize(rows[0]) : null;
}

export interface ProjectStats {
  project: string;
  calls_24h: number;
  errors_24h: number;
  avg_ms_24h: number | null;
  last_event_at: string | null;
}

export async function statsByProject(): Promise<ProjectStats[]> {
  if (!eventsPersistent()) {
    const since = new Date(Date.now() - 864e5).toISOString();
    const map = new Map<string, ProjectStats & { _sum: number }>();
    for (const e of memory) {
      const s = map.get(e.project) ?? { project: e.project, calls_24h: 0, errors_24h: 0, avg_ms_24h: null, last_event_at: null, _sum: 0 };
      if (!s.last_event_at || e.created_at > s.last_event_at) s.last_event_at = e.created_at;
      if (e.created_at >= since) {
        s.calls_24h++;
        s._sum += e.duration_ms;
        if (e.status !== "ok") s.errors_24h++;
        s.avg_ms_24h = Math.round(s._sum / s.calls_24h);
      }
      map.set(e.project, s);
    }
    return [...map.values()].map(({ _sum, ...s }) => s);
  }
  const { rows } = await getPool(ENV).query(
    `select project,
            count(*) filter (where created_at > now() - interval '24 hours')::int as calls_24h,
            count(*) filter (where created_at > now() - interval '24 hours' and status <> 'ok')::int as errors_24h,
            round(avg(duration_ms) filter (where created_at > now() - interval '24 hours'))::int as avg_ms_24h,
            max(created_at) as last_event_at
       from public.harness_events group by project`,
  );
  return rows.map((r) => ({ ...r, last_event_at: r.last_event_at ? new Date(r.last_event_at).toISOString() : null }));
}

function normalize(r: Record<string, unknown>): HarnessEvent {
  return { ...(r as unknown as HarnessEvent), created_at: new Date(r.created_at as string).toISOString() };
}

/** Solo para pruebas. */
export function _resetMemory() {
  memory.length = 0;
}
