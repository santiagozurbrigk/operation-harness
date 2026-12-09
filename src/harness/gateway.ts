import { claim, createApproval, finish, type Approval } from "./approvals";
import { recordEvent } from "./events";
import type { HarnessEvent, ToolContext, ToolDef } from "./types";

type Result = { ok: true; output: unknown; event: HarnessEvent } | { ok: false; error: string; event: HarnessEvent };

/**
 * Único punto por el que se ejecuta una tool: valida, aplica permisos, mide y deja el evento.
 * Lectura: se ejecuta en el momento. Escritura: NO se ejecuta; queda un pedido pendiente que una
 * persona aprueba o rechaza en el panel (ver decide()).
 */
export async function execute(tool: ToolDef, rawArgs: unknown, ctx: ToolContext, source: HarnessEvent["source"] = "mcp"): Promise<Result> {
  const started = Date.now();
  const base = { source, project: tool.project, actor: ctx.actor, tool: tool.name, kind: tool.kind };

  const parsed = tool.input.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    const error = "Parámetros inválidos: " + parsed.error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; ");
    const event = await recordEvent({ ...base, status: "error", duration_ms: 0, input: rawArgs, output: null, error });
    return { ok: false, error, event };
  }

  try {
    if (tool.kind === "read") {
      const output = await tool.run(parsed.data, ctx);
      const event = await recordEvent({ ...base, status: "ok", duration_ms: Date.now() - started, input: parsed.data, output, error: null });
      return { ok: true, output, event };
    }
    if (!tool.preview) throw new Error("Esta tool de escritura no define una vista previa y no se puede pedir.");
    // La vista previa valida el pedido contra el estado actual (por ejemplo, que el registro exista).
    const preview = await tool.preview(parsed.data);
    const approval = await createApproval({ project: tool.project, tool: tool.name, kind: tool.kind, actor: ctx.actor, input: parsed.data, preview });
    const output = {
      estado: "pendiente_de_aprobacion",
      pedido_id: approval.id,
      mensaje: "El cambio NO se aplicó todavía. Una persona del equipo tiene que aprobarlo en el panel del harness (pestaña Aprobaciones). Consultá el resultado con harness_aprobacion.",
      vence: approval.expires_at,
      vista_previa: preview,
    };
    const event = await recordEvent({ ...base, status: "pending", duration_ms: Date.now() - started, input: parsed.data, output, error: null });
    return { ok: true, output, event };
  } catch (e) {
    const error = (e as Error).message || String(e);
    const event = await recordEvent({ ...base, status: "error", duration_ms: Date.now() - started, input: parsed.data, output: null, error });
    return { ok: false, error, event };
  }
}

/** Decisión humana sobre un pedido. Aprobar lo ejecuta; rechazar lo cierra. Todo queda en el log. */
export async function decide(
  id: string, decision: "approve" | "reject", by: string, find: (name: string) => ToolDef | undefined, note?: string,
): Promise<{ ok: boolean; message: string; approval: Approval | null }> {
  const approval = await claim(id, decision === "approve" ? "executing" : "rejected", by, note);
  if (!approval) return { ok: false, message: "El pedido ya no está pendiente (lo decidió otra persona o venció).", approval: null };
  const base = { source: "panel" as const, project: approval.project, actor: by, tool: approval.tool, kind: approval.kind };
  const ref = { pedido_id: approval.id, pedido_por: approval.actor };

  if (decision === "reject") {
    await recordEvent({ ...base, status: "denied", duration_ms: 0, input: { ...ref, args: approval.input }, output: null, error: note ? `Rechazado: ${note}` : "Rechazado" });
    return { ok: true, message: "Pedido rechazado.", approval };
  }

  const started = Date.now();
  try {
    const tool = find(approval.tool);
    if (!tool || tool.kind === "read") throw new Error(`La tool ${approval.tool} ya no existe o no es de escritura.`);
    const args = tool.input.parse(approval.input);
    const output = await tool.run(args, { actor: by });
    await finish(approval.id, "executed", output, null);
    await recordEvent({ ...base, status: "ok", duration_ms: Date.now() - started, input: { ...ref, args }, output, error: null });
    return { ok: true, message: "Aprobado y aplicado.", approval };
  } catch (e) {
    const error = (e as Error).message || String(e);
    await finish(approval.id, "failed", null, error);
    await recordEvent({ ...base, status: "error", duration_ms: Date.now() - started, input: { ...ref, args: approval.input }, output: null, error });
    return { ok: false, message: "Se aprobó pero falló al aplicarse: " + error, approval };
  }
}
