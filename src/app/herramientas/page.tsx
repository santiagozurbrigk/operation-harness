import { z } from "zod";
import { TOOLS } from "@/harness/registry";
import { requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";

export default async function ToolsPage() {
  await requirePanel();
  const groups = Map.groupBy(TOOLS, (t) => t.project);
  return (
    <>
      <h1>Herramientas</h1>
      <p className="sub">Lo que un agente conectado al harness puede hacer hoy. {TOOLS.length} tools. Las de tipo write no aplican nada por sí solas: dejan un pedido en Aprobaciones.</p>
      {[...groups].map(([project, tools]) => (
        <div key={project}>
          <h2>{project}</h2>
          <table>
            <thead><tr><th style={{ width: 230 }}>Tool</th><th>Qué hace</th><th style={{ width: 200 }}>Parámetros</th><th style={{ width: 70 }}>Tipo</th></tr></thead>
            <tbody>
              {tools.map((t) => {
                const props = (z.toJSONSchema(t.input) as { properties?: Record<string, unknown>; required?: string[] });
                return (
                  <tr key={t.name}>
                    <td className="mono">{t.name}</td>
                    <td>{t.description}</td>
                    <td className="mono">{Object.keys(props.properties ?? {}).map((k) => (props.required?.includes(k) ? k : k + "?")).join(", ") || "—"}</td>
                    <td><span className={`pill ${t.kind}`}>{t.kind}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
