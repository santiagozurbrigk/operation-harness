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
  run: (args: z.infer<S>, ctx: ToolContext) => Promise<unknown>;
}

export function defineTool<S extends z.ZodObject>(t: ToolDef<S>): ToolDef<S> {
  return t;
}

export interface HarnessEvent {
  id: string;
  created_at: string;
  source: "mcp" | "panel" | "webhook" | "github" | "vercel";
  project: ProjectId;
  actor: string;
  tool: string;
  kind: ToolKind;
  status: "ok" | "error" | "denied";
  duration_ms: number;
  input: unknown;
  output: unknown;
  error: string | null;
}
