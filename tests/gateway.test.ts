import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { _resetMemory, clip, getEvent, listEvents, statsByProject } from "@/harness/events";
import { execute } from "@/harness/gateway";
import { TOOLS } from "@/harness/registry";
import { defineTool, type ToolDef } from "@/harness/types";
import { actorForToken, panelCookieOk, panelCookieValue, panelPasswordOk } from "@/lib/auth";

const echo = defineTool({
  name: "eco", project: "harness", title: "Eco", description: "", kind: "read",
  input: z.object({ texto: z.string() }),
  run: async ({ texto }) => ({ dijo: texto }),
}) as unknown as ToolDef;

beforeEach(() => {
  delete process.env.HARNESS_DATABASE_URL;
  _resetMemory();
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

  it("niega las tools de escritura en la fase 1 y no las ejecuta", async () => {
    let ran = false;
    const write = { ...echo, name: "escribir", kind: "write", run: async () => { ran = true; } } as ToolDef;
    const res = await execute(write, { texto: "x" }, { actor: "a" });
    expect(res.ok).toBe(false);
    expect(ran).toBe(false);
    expect(res.event.status).toBe("denied");
  });

  it("recorta salidas enormes en el log", () => {
    const big = clip({ x: "a".repeat(100_000) }) as { _recortado: boolean };
    expect(big._recortado).toBe(true);
  });
});

describe("registro de tools", () => {
  it("todas son de lectura y tienen nombre único", () => {
    expect(TOOLS.every((t) => t.kind === "read")).toBe(true);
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
