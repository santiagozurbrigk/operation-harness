import { recordEvent } from "./events";
import type { HarnessEvent, ToolContext, ToolDef } from "./types";

export class ToolError extends Error {}

/**
 * Único punto por el que se ejecuta una tool: valida, aplica permisos, mide y deja el evento.
 * Fase 1: solo lectura. Las tools de escritura quedan registradas como «denied».
 */
export async function execute(
  tool: ToolDef,
  rawArgs: unknown,
  ctx: ToolContext,
  source: HarnessEvent["source"] = "mcp",
): Promise<{ ok: true; output: unknown; event: HarnessEvent } | { ok: false; error: string; event: HarnessEvent }> {
  const started = Date.now();
  const base = { source, project: tool.project, actor: ctx.actor, tool: tool.name, kind: tool.kind };

  if (tool.kind !== "read") {
    const error = "Las tools de escritura todavía no están habilitadas (fase 1: solo lectura).";
    const event = await recordEvent({ ...base, status: "denied", duration_ms: 0, input: rawArgs, output: null, error });
    return { ok: false, error, event };
  }

  const parsed = tool.input.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    const error = "Parámetros inválidos: " + parsed.error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; ");
    const event = await recordEvent({ ...base, status: "error", duration_ms: 0, input: rawArgs, output: null, error });
    return { ok: false, error, event };
  }

  try {
    const output = await tool.run(parsed.data, ctx);
    const event = await recordEvent({ ...base, status: "ok", duration_ms: Date.now() - started, input: parsed.data, output, error: null });
    return { ok: true, output, event };
  } catch (e) {
    const error = (e as Error).message || String(e);
    const event = await recordEvent({ ...base, status: "error", duration_ms: Date.now() - started, input: parsed.data, output: null, error });
    return { ok: false, error, event };
  }
}
