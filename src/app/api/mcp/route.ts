import { AsyncLocalStorage } from "node:async_hooks";
import { createMcpHandler } from "mcp-handler";
import { CONTEXT_IDS, readContext } from "@/harness/context";
import { execute } from "@/harness/gateway";
import { TOOLS } from "@/harness/registry";
import { actorForToken, bearer } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const actorStore = new AsyncLocalStorage<string>();

const INSTRUCTIONS = `Harness de Genesis: un solo punto de acceso a todos los proyectos del negocio.
- Empezá por harness_contexto (proyecto «general») si no conocés el negocio.
- Para cualquier pregunta sobre una persona, usá cliente_360 con su email.
- platform_* lee Genesis Platform (campus, CRM, clientes, pagos, SOPs); webinars_* lee el panel de webinars; repo_* lee los archivos de cualquier proyecto (en agency están bases, SOPs, lanzamientos y funnels).
- Casi todo es de solo lectura. Las tools de escritura (hoy: platform_sop_crear y platform_sop_actualizar) NO aplican el cambio: dejan un pedido que una persona aprueba en el panel. Decile al usuario que tiene que aprobarlo ahí y consultá el resultado con harness_aprobacion.
- Cada llamada queda registrada en el panel.`;

const handler = createMcpHandler(
  (server) => {
    for (const tool of TOOLS) {
      server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.input,
          annotations: { readOnlyHint: tool.kind === "read", destructiveHint: tool.kind === "destructive" },
        },
        async (args: unknown) => {
          const res = await execute(tool, args, { actor: actorStore.getStore() ?? "mcp" });
          return res.ok
            ? { content: [{ type: "text" as const, text: JSON.stringify(res.output, null, 1) }] }
            : { isError: true, content: [{ type: "text" as const, text: res.error }] };
        },
      );
    }
    for (const id of CONTEXT_IDS) {
      server.registerResource(
        `contexto-${id}`,
        `genesis://contexto/${id}`,
        { title: `Contexto: ${id}`, mimeType: "text/markdown" },
        async (uri) => ({ contents: [{ uri: uri.href, text: await readContext(id) }] }),
      );
    }
  },
  { serverInfo: { name: "genesis-harness", version: "0.1.0" }, instructions: INSTRUCTIONS },
);

async function guarded(req: Request): Promise<Response> {
  const actor = actorForToken(bearer(req));
  if (!actor) {
    return Response.json(
      { error: "No autorizado: falta un token válido en el header Authorization: Bearer <token>." },
      { status: 401, headers: { "www-authenticate": "Bearer" } },
    );
  }
  return actorStore.run(actor, () => handler(req));
}

export { guarded as GET, guarded as POST, guarded as DELETE };
