import { z } from "zod";
import { ro, write } from "../db";
import { defineTool, type ApprovalPreview } from "../types";

const RO = "PLATFORM_DATABASE_URL";
const RW = "PLATFORM_WRITE_DATABASE_URL";

const campos = {
  title: z.string().trim().min(3).max(160),
  area: z.string().trim().min(2).max(60).describe("Ventas, Onboarding, Finanzas, Operaciones…"),
  description: z.string().trim().max(400).describe("Resumen de una o dos líneas"),
  url: z.string().url().describe("Link al SOP (artifact, Doc, Loom)"),
  body: z.string().trim().min(1).max(60_000).describe("El SOP escrito en texto"),
  audience: z.enum(["equipo", "admin"]).describe("equipo: admins, SDRs y closers. admin: solo admins."),
  published: z.boolean().describe("false = borrador, no lo ve el equipo"),
};
const corto = (v: unknown) => (typeof v === "string" && v.length > 600 ? v.slice(0, 600) + `… (${v.length} caracteres)` : v);

const crear = z.object({
  title: campos.title, area: campos.area,
  description: campos.description.optional(), url: campos.url.optional(), body: campos.body.optional(),
  audience: campos.audience.optional(), published: campos.published.optional(),
}).refine((v) => v.url || v.body, { message: "Hace falta url o body (el link al SOP o su texto)." });

const actualizar = z.object({
  id: z.string().uuid(),
  title: campos.title.optional(), area: campos.area.optional(), description: campos.description.optional(),
  url: campos.url.optional(), body: campos.body.optional(), audience: campos.audience.optional(), published: campos.published.optional(),
}).refine((v) => Object.keys(v).some((k) => k !== "id"), { message: "Indicá al menos un campo a cambiar." });

const EDITABLES = ["title", "area", "description", "url", "body", "audience", "published"] as const;

export const platformWriteTools = [
  defineTool({
    name: "platform_sop_crear",
    project: "platform",
    title: "Crear un SOP",
    kind: "write",
    description:
      "Pide crear un SOP en el panel de Genesis Platform. NO se crea en el momento: queda pendiente hasta que una persona lo aprueba en el panel del harness. Por defecto se crea como borrador (published=false).",
    input: crear,
    preview: async (a): Promise<ApprovalPreview> => ({
      titulo: `Crear el SOP «${a.title}» en ${a.area} (${a.published ? "publicado" : "borrador"})`,
      cambios: [
        { campo: "title", despues: a.title }, { campo: "area", despues: a.area },
        ...(a.description ? [{ campo: "description", despues: a.description }] : []),
        ...(a.url ? [{ campo: "url", despues: a.url }] : []),
        ...(a.body ? [{ campo: "body", despues: corto(a.body) }] : []),
        { campo: "audience", despues: a.audience ?? "equipo" }, { campo: "published", despues: a.published ?? false },
      ],
    }),
    run: (a) =>
      write(RW, async (q) => {
        const [row] = await q(
          `insert into sops (title, area, description, url, body, audience, published, position)
           values ($1, $2, $3, $4, $5, $6, $7, coalesce((select max(position) + 1 from sops where area = $2), 0))
           returning id, title, area, audience, published, created_at`,
          [a.title, a.area, a.description ?? null, a.url ?? null, a.body ?? null, a.audience ?? "equipo", a.published ?? false],
        );
        return { creado: row };
      }),
  }),

  defineTool({
    name: "platform_sop_actualizar",
    project: "platform",
    title: "Editar un SOP",
    kind: "write",
    description:
      "Pide cambiar campos de un SOP existente (título, área, texto, link, audiencia, publicar u ocultar). NO se aplica en el momento: queda pendiente hasta que una persona lo aprueba en el panel. Buscar el id con platform_sops.",
    input: actualizar,
    preview: async (a): Promise<ApprovalPreview> => {
      const [actual] = await ro(RO, "select * from sops where id = $1", [a.id]);
      if (!actual) throw new Error(`No existe un SOP con id ${a.id}.`);
      const cambios = EDITABLES.filter((k) => a[k] !== undefined && a[k] !== actual[k])
        .map((k) => ({ campo: k, antes: corto(actual[k]), despues: corto(a[k]) }));
      if (!cambios.length) throw new Error("El SOP ya tiene esos valores: no hay nada que cambiar.");
      return { titulo: `Editar el SOP «${actual.title}»`, cambios };
    },
    run: (a) =>
      write(RW, async (q) => {
        const sets: string[] = [];
        const params: unknown[] = [a.id];
        for (const k of EDITABLES) if (a[k] !== undefined) { params.push(a[k]); sets.push(`${k} = $${params.length}`); }
        const [row] = await q(
          `update sops set ${sets.join(", ")}, updated_at = now() where id = $1
           returning id, title, area, audience, published, updated_at`, params);
        if (!row) throw new Error(`No existe un SOP con id ${a.id}.`);
        return { actualizado: row };
      }),
  }),
];
