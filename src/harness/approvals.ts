import { randomUUID } from "node:crypto";
import { getPool, isConfigured } from "./db";
import type { ApprovalPreview, ProjectId, ToolKind } from "./types";

const ENV = "HARNESS_DATABASE_URL";
const TTL_HOURS = 72;

export type ApprovalStatus = "pending" | "executing" | "executed" | "failed" | "rejected";

export interface Approval {
  id: string;
  created_at: string;
  expires_at: string;
  project: ProjectId;
  tool: string;
  kind: ToolKind;
  actor: string;
  input: unknown;
  preview: ApprovalPreview | null;
  status: ApprovalStatus;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  result: unknown;
  error: string | null;
}

const g = globalThis as unknown as { __harnessApprovals?: Approval[] };
const memory: Approval[] = (g.__harnessApprovals ??= []);
const persistent = () => isConfigured(ENV);
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const norm = (r: Record<string, unknown>): Approval =>
  ({ ...(r as unknown as Approval), created_at: iso(r.created_at)!, expires_at: iso(r.expires_at)!, decided_at: iso(r.decided_at) });

export async function createApproval(a: Pick<Approval, "project" | "tool" | "kind" | "actor" | "input" | "preview">): Promise<Approval> {
  const now = Date.now();
  const row: Approval = {
    ...a, id: randomUUID(), created_at: new Date(now).toISOString(), expires_at: new Date(now + TTL_HOURS * 36e5).toISOString(),
    status: "pending", decided_by: null, decided_at: null, decision_note: null, result: null, error: null,
  };
  if (!persistent()) { memory.unshift(row); return row; }
  await getPool(ENV).query(
    `insert into public.harness_approvals (id, created_at, expires_at, project, tool, kind, actor, input, preview)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [row.id, row.created_at, row.expires_at, row.project, row.tool, row.kind, row.actor, JSON.stringify(row.input), JSON.stringify(row.preview)],
  );
  return row;
}

export async function getApproval(id: string): Promise<Approval | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!persistent()) return memory.find((a) => a.id === id) ?? null;
  const { rows } = await getPool(ENV).query("select * from public.harness_approvals where id = $1", [id]);
  return rows[0] ? norm(rows[0]) : null;
}

export async function listApprovals(o: { status?: ApprovalStatus; limit?: number } = {}): Promise<Approval[]> {
  const limit = Math.min(o.limit ?? 50, 200);
  if (!persistent()) return memory.filter((a) => !o.status || a.status === o.status).slice(0, limit);
  const { rows } = await getPool(ENV).query(
    `select * from public.harness_approvals where ($1::text is null or status = $1) order by created_at desc limit $2`,
    [o.status ?? null, limit],
  );
  return rows.map(norm);
}

export async function pendingCount(): Promise<number> {
  if (!persistent()) return memory.filter((a) => a.status === "pending" && a.expires_at > new Date().toISOString()).length;
  const { rows } = await getPool(ENV).query("select count(*)::int as n from public.harness_approvals where status = 'pending' and expires_at > now()");
  return rows[0].n;
}

/**
 * Toma un pedido pendiente para decidirlo. Es atómico: si dos personas aprueban a la vez, solo una
 * lo obtiene, así un cambio nunca se ejecuta dos veces. Devuelve null si ya no está pendiente o venció.
 */
export async function claim(id: string, to: "executing" | "rejected", by: string, note?: string): Promise<Approval | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const at = new Date().toISOString();
  if (!persistent()) {
    const a = memory.find((x) => x.id === id);
    if (!a || a.status !== "pending" || a.expires_at <= at) return null;
    Object.assign(a, { status: to, decided_by: by, decided_at: at, decision_note: note ?? null });
    return a;
  }
  const { rows } = await getPool(ENV).query(
    `update public.harness_approvals set status = $2, decided_by = $3, decided_at = now(), decision_note = $4
      where id = $1 and status = 'pending' and expires_at > now() returning *`,
    [id, to, by, note ?? null],
  );
  return rows[0] ? norm(rows[0]) : null;
}

export async function finish(id: string, status: "executed" | "failed", result: unknown, error: string | null): Promise<void> {
  if (!persistent()) {
    const a = memory.find((x) => x.id === id);
    if (a) Object.assign(a, { status, result, error });
    return;
  }
  await getPool(ENV).query("update public.harness_approvals set status = $2, result = $3, error = $4 where id = $1 and status = 'executing'",
    [id, status, JSON.stringify(result ?? null), error]);
}

/** Solo para pruebas. */
export function _resetApprovals() { memory.length = 0; }
