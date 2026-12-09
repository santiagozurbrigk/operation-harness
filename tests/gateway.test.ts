import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { _resetMemory, clip, getEvent, listEvents, statsByProject } from "@/harness/events";
import { _resetApprovals, getApproval, listApprovals } from "@/harness/approvals";
import { decide, execute } from "@/harness/gateway";
import { TOOLS } from "@/harness/registry";
import { defineTool, type ToolDef } from "@/harness/types";
import { actorForToken, panelCookieOk, panelCookieValue, panelPasswordOk } from "@/lib/auth";

const echo = defineTool({
  name: "eco", project: "harness", title: "Eco", description: "", kind: "read",
  input: z.object({ texto: z.string() }),
  run: async ({ texto }) => ({ dijo: texto }),
}) as unknown as ToolDef;

let applied: string[] = [];
const writer = {
  ...echo, name: "escribir", kind: "write",
  preview: async ({ texto }: { texto: string }) => {
    if (texto === "invalido") throw new Error("no existe");
    return { titulo: `Escribir ${texto}`, cambios: [{ campo: "texto", despues: texto }] };
  },
  run: async ({ texto }: { texto: string }) => {
    if (texto === "romper") throw new Error("no se pudo");
    applied.push(texto);
    return { hecho: texto };
  },
} as unknown as ToolDef;
const find = (name: string) => (name === "escribir" ? writer : undefined);

beforeEach(() => {
  delete process.env.HARNESS_DATABASE_URL;
  _resetMemory();
  _resetApprovals();
  applied = [];
});

describe("gateway", () => {
  it("ejecuta, devuelve la salida y deja el evento con entrada y salida", async () => {
    const res = await execute(echo, { texto: "hola" }, { actor: "santi" });
    expect(res.ok && res.output).toEqual({ dijo: "hola" });
    const full = await getEvent(res.event.id);
    expect(full).toMatchObject({ actor: "santi", tool: "eco", status: "ok", input: { texto: "hola" }, output: { dijo: "hola" } });
    expect((await listEvents())[0].id).toBe(res.event.id);
  });

  it("registra los parámetros inválidos como error sin ejecutar", async () => {
    const res = await execute(echo, { texto: 3 }, { actor: "a" });
    expect(res.ok).toBe(false);
    expect((await listEvents({ status: "error" })).length).toBe(1);
  });

  it("registra el error cuando la tool falla", async () => {
    const boom = { ...echo, name: "boom", run: async () => { throw new Error("se rompió"); } } as ToolDef;
    const res = await execute(boom, { texto: "x" }, { actor: "a" });
    expect(res.ok === false && res.error).toBe("se rompió");
    expect((await statsByProject())[0]).toMatchObject({ project: "harness", calls_24h: 1, errors_24h: 1 });
  });

  it("una tool de escritura no se ejecuta: deja un pedido pendiente con su vista previa", async () => {
    const res = await execute(writer, { texto: "x" }, { actor: "agente" });
    expect(applied).toEqual([]);
    expect(res.event.status).toBe("pending");
    const out = (res.ok && res.output) as { pedido_id: string; estado: string };
    expect(out.estado).toBe("pendiente_de_aprobacion");
    expect(await getApproval(out.pedido_id)).toMatchObject({ status: "pending", actor: "agente", preview: { titulo: "Escribir x" } });
  });

  it("aprobar ejecuta una sola vez aunque se apruebe dos veces a la vez", async () => {
    const res = await execute(writer, { texto: "hola" }, { actor: "agente" });
    const id = ((res.ok && res.output) as { pedido_id: string }).pedido_id;
    const [a, b] = await Promise.all([decide(id, "approve", "Santi", find), decide(id, "approve", "Manu", find)]);
    expect([a.ok, b.ok].filter(Boolean).length).toBe(1);
    expect(applied).toEqual(["hola"]);
    expect(await getApproval(id)).toMatchObject({ status: "executed", result: { hecho: "hola" } });
    expect((await listEvents({ status: "ok" }))[0]).toMatchObject({ source: "panel", tool: "escribir" });
  });

  it("rechazar no ejecuta y después ya no se puede aprobar", async () => {
    const res = await execute(writer, { texto: "no" }, { actor: "agente" });
    const id = ((res.ok && res.output) as { pedido_id: string }).pedido_id;
    expect((await decide(id, "reject", "Santi", find, "no corresponde")).ok).toBe(true);
    expect((await decide(id, "approve", "Santi", find)).ok).toBe(false);
    expect(applied).toEqual([]);
    expect(await getApproval(id)).toMatchObject({ status: "rejected", decision_note: "no corresponde", decided_by: "Santi" });
  });

  it("si falla al aplicarse queda como fallido con el error", async () => {
    const res = await execute(writer, { texto: "romper" }, { actor: "agente" });
    const id = ((res.ok && res.output) as { pedido_id: string }).pedido_id;
    const d = await decide(id, "approve", "Santi", find);
    expect(d.ok).toBe(false);
    expect(await getApproval(id)).toMatchObject({ status: "failed", error: "no se pudo" });
  });

  it("si la vista previa rechaza el pedido, no se crea nada", async () => {
    const res = await execute(writer, { texto: "invalido" }, { actor: "agente" });
    expect(res.ok).toBe(false);
    expect((await listApprovals()).length).toBe(0);
  });

  it("recorta salidas enormes en el log", () => {
    const big = clip({ x: "a".repeat(100_000) }) as { _recortado: boolean };
    expect(big._recortado).toBe(true);
  });
});

describe("registro de tools", () => {
  it("tienen nombre único y toda tool de escritura define su vista previa", () => {
    expect(TOOLS.filter((t) => t.kind !== "read").every((t) => typeof t.preview === "function")).toBe(true);
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
  });
});

describe("auth", () => {
  it("resuelve el actor por token y rechaza tokens cortos o desconocidos", () => {
    process.env.HARNESS_MCP_TOKENS = "santi:token-largo-de-santi-001, manu:token-largo-de-manu-0002,corto:abc";
    expect(actorForToken("token-largo-de-santi-001")).toBe("santi");
    expect(actorForToken("token-largo-de-manu-0002")).toBe("manu");
    expect(actorForToken("abc")).toBeNull();
    expect(actorForToken("otro")).toBeNull();
    expect(actorForToken(null)).toBeNull();
    delete process.env.HARNESS_MCP_TOKENS;
    expect(actorForToken("token-largo-de-santi-001")).toBeNull();
  });

  it("valida la contraseña y la cookie del panel", () => {
    delete process.env.PANEL_PASSWORD;
    expect(panelCookieValue()).toBeNull();
    expect(panelCookieOk("x")).toBe(false);
    process.env.PANEL_PASSWORD = "clave-del-panel";
    expect(panelPasswordOk("clave-del-panel")).toBe(true);
    expect(panelPasswordOk("otra")).toBe(false);
    expect(panelCookieOk(panelCookieValue()!)).toBe(true);
    expect(panelCookieOk("clave-del-panel")).toBe(false);
  });
});
