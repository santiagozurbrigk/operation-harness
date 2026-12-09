import { crossTools } from "./adapters/cross";
import { platformTools } from "./adapters/platform";
import { repoTools } from "./adapters/repos";
import { webinarsTools } from "./adapters/webinars";
import type { ToolDef } from "./types";

export const TOOLS: ToolDef[] = [...crossTools, ...platformTools, ...webinarsTools, ...repoTools] as unknown as ToolDef[];

export function findTool(name: string): ToolDef | undefined {
  return TOOLS.find((t) => t.name === name);
}
