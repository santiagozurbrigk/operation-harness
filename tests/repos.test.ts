import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { repoTools } from "@/harness/adapters/repos";

// GitHub de mentira con la misma forma de respuesta que la API real.
let server: Server;
const seen: string[] = [];
const tool = (name: string) => repoTools.find((t) => t.name === name)! as unknown as { run: (a: unknown, c: unknown) => Promise<any> };

beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push(req.url!);
    if (req.url!.includes("/git/trees/HEAD")) {
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ sha: "abc", truncated: false, tree: [
        { path: "agentes", type: "tree" },
        { path: "agentes/mi-negocio/README.md", type: "blob", size: 10 },
        { path: "agentes/mi-negocio/bases/01-avatar.md", type: "blob", size: 20 },
        { path: "agentes/mi-negocio/bases/img/foto.png", type: "blob", size: 30 },
        { path: "agentes/mi-negocio/lanzamientos/2026-11-17-webinar/mails/01.md", type: "blob", size: 40 },
      ] }));
    }
    if (req.url!.includes("/contents/agentes/mi-negocio/README.md")) return res.end("# Hola\ncontenido");
    res.statusCode = 404;
    res.end("{}");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.GITHUB_API_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  delete process.env.GITHUB_TOKEN;
});
afterAll(() => server.close());

describe("repo_*", () => {
  it("lista una carpeta y resume las subcarpetas más profundas", async () => {
    const out = await tool("repo_listar").run({ proyecto: "agency", carpeta: "agentes/mi-negocio", profundidad: 2 }, {});
    expect(out.archivos.map((a: { ruta: string }) => a.ruta)).toEqual(["agentes/mi-negocio/README.md", "agentes/mi-negocio/bases/01-avatar.md"]);
    expect(out.carpetas_mas_profundas).toEqual([
      { ruta: "agentes/mi-negocio/bases/img", archivos: 1 },
      { ruta: "agentes/mi-negocio/lanzamientos/2026-11-17-webinar", archivos: 1 },
    ]);
  });

  it("lee un archivo de texto y rechaza rutas raras y binarios", async () => {
    const out = await tool("repo_leer").run({ proyecto: "agency", ruta: "agentes/mi-negocio/README.md" }, {});
    expect(out).toMatchObject({ contenido: "# Hola\ncontenido", sigue: null, repo: "santiagozurbrigk/agency" });
    await expect(tool("repo_leer").run({ proyecto: "agency", ruta: "../secreto.md" }, {})).rejects.toThrow("Ruta inválida");
    await expect(tool("repo_leer").run({ proyecto: "agency", ruta: "a/foto.png" }, {})).rejects.toThrow("archivos de texto");
  });

  it("busca por nombre y avisa que sin token no busca en el contenido", async () => {
    const out = await tool("repo_buscar").run({ proyecto: "agency", q: "avatar" }, {});
    expect(out.por_nombre).toEqual(["agentes/mi-negocio/bases/01-avatar.md"]);
    expect(out.por_contenido).toContain("GITHUB_TOKEN");
  });

  it("explica el 404 de un repo sin acceso", async () => {
    await expect(tool("repo_leer").run({ proyecto: "agency", ruta: "no/existe.md" }, {})).rejects.toThrow("404");
  });
});

describe("repo_cambios", () => {
  it("arma commits, PRs y deploys, y avisa lo que no pudo leer", async () => {
    const { repoChanges, _clearChangesCache } = await import("@/harness/changes");
    _clearChangesCache();
    server.removeAllListeners("request");
    server.on("request", (req, res) => {
      const u = req.url!;
      res.setHeader("content-type", "application/json");
      if (u.includes("/commits?")) return res.end(JSON.stringify([{ sha: "abcdef1234", html_url: "https://x/c", author: { login: "santi" }, commit: { message: "Arregla el form\n\ndetalle", author: { name: "S", date: "2026-12-09T20:00:00Z" } } }]));
      if (u.includes("/pulls?")) return res.end(JSON.stringify([
        { number: 5, title: "Uno", state: "closed", merged_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", user: { login: "a" }, html_url: "https://x/5" },
        { number: 6, title: "Dos", state: "open", draft: true, merged_at: null, updated_at: "2026-12-02T00:00:00Z", user: { login: "b" }, html_url: "https://x/6" },
      ]));
      if (u.includes("/statuses")) return res.end(JSON.stringify([{ state: "success", environment_url: "https://app.vercel.app" }]));
      if (u.includes("/deployments?")) { res.statusCode = 404; return res.end("{}"); }
      res.statusCode = 404; res.end("{}");
    });
    const out = await repoChanges("agency");
    expect(out.commits[0]).toMatchObject({ sha: "abcdef1", mensaje: "Arregla el form", autor: "santi" });
    expect(out.pull_requests.map((p) => p.estado)).toEqual(["mergeado", "borrador"]);
    expect(out.deploys).toEqual([]);
    expect(out.avisos[0]).toContain("deploys");
  });
});
