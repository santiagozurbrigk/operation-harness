import type { z } from "zod";

export type ProjectId = "platform" | "webinars" | "agency" | "cerebro" | "harness";
export type ToolKind = "read" | "write" | "destructive";

export interface ToolContext {
  /** Quién llama: nombre del cliente MCP o del usuario del panel. */
  actor: string;
}

export interface ToolDef<S extends z.ZodObject = z.ZodObject> {
  name: string;
  project: ProjectId;
  title: string;
  description: string;
  kind: ToolKind;
  input: S;
  /**
   * Lectura: devuelve el resultado. Escritura: aplica el cambio, y solo se llama después de que
   * una persona aprueba el pedido en el panel.
   */
  run: (args: z.infer<S>, ctx: ToolContext) => Promise<unknown>;
  /** Solo escritura: describe el cambio (y el antes/después) para quien aprueba. No modifica nada. */
  preview?: (args: z.infer<S>) => Promise<ApprovalPreview>;
}

export interface ApprovalPreview {
  titulo: string;
  cambios: { campo: string; antes?: unknown; despues: unknown }[];
}

export function defineTool<S extends z.ZodObject>(t: ToolDef<S>): ToolDef<S> {
  return t;
}

export interface HarnessEvent {
  id: string;
  created_at: string;
  source: "mcp" | "panel" | "webhook" | "github" | "vercel" | "cron";
  project: ProjectId;
  actor: string;
  tool: string;
  kind: ToolKind;
  status: "ok" | "error" | "denied" | "pending";
  duration_ms: number;
  input: unknown;
  output: unknown;
  error: string | null;
}
