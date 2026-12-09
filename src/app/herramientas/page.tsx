import type { Metadata } from "next";
import { z } from "zod";
import { PROJECTS } from "@/harness/projects";
import { TOOLS } from "@/harness/registry";
import { PageHeader, Section } from "@/components/ui";
import { requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Herramientas" };

export default async function ToolsPage() {
  await requirePanel();
  const groups = Map.groupBy(TOOLS, (t) => t.project);
  const name = (id: string) => PROJECTS.find((p) => p.id === id)?.name ?? (id === "harness" ? "Harness (cruza todos los proyectos)" : id);
  return (
    <>
      <PageHeader title="Herramientas" sub={`Lo que un agente conectado al harness puede hacer hoy: ${TOOLS.length} herramientas. Las de escritura no aplican nada por sí solas; dejan un pedido en Aprobaciones.`} />
      {[...groups].map(([project, tools]) => (
        <Section key={project} title={`${name(project)} · ${tools.length}`}>
          <div className="tablewrap"><table>
            <thead><tr><th>Herramienta</th><th>Qué hace</th><th>Parámetros</th><th>Tipo</th></tr></thead>
            <tbody>
              {tools.map((t) => {
                const props = (z.toJSONSchema(t.input) as { properties?: Record<string, unknown>; required?: string[] });
                return (
                  <tr key={t.name}>
                    <td className="mono nowrap">{t.name}</td>
                    <td>{t.description}</td>
                    <td className="mono">{Object.keys(props.properties ?? {}).map((k) => (props.required?.includes(k) ? k : k + "?")).join(", ") || "—"}</td>
                    <td><span className={`pill ${t.kind === "read" ? "" : t.kind}`}>{t.kind === "read" ? "lectura" : "escritura"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </Section>
      ))}
    </>
  );
}
