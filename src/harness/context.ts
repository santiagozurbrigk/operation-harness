import { readFile } from "node:fs/promises";
import path from "node:path";
import { PROJECTS } from "./projects";

/** Contexto escrito para la IA: qué es cada proyecto, sus entidades y cómo leerlo. Vive en /context. */
export async function readContext(id: string): Promise<string> {
  if (id !== "general" && !PROJECTS.some((p) => p.id === id)) throw new Error(`No hay contexto para «${id}».`);
  return readFile(path.join(process.cwd(), "context", `${id}.md`), "utf8");
}

export const CONTEXT_IDS = ["general", ...PROJECTS.map((p) => p.id)];
