import { listEvents } from "@/harness/events";
import { PROJECTS } from "@/harness/projects";
import { requirePanel } from "@/lib/panel";
import { EventsTable } from "../EventsTable";

export const dynamic = "force-dynamic";

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ project?: string; status?: string; tool?: string }> }) {
  await requirePanel();
  const f = await searchParams;
  const events = await listEvents({ project: f.project || undefined, status: f.status || undefined, tool: f.tool || undefined, limit: 200 });
  const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <h1>Interacciones</h1>
      <p className="sub">Cada llamada que pasó por el harness: quién, qué tool, contra qué proyecto y cómo terminó. Clic en una fila para ver entrada y salida.</p>
      <form className="filters" method="get">
        <select name="project" defaultValue={f.project ?? ""}>
          <option value="">Todos los proyectos</option>
          {[...PROJECTS.map((p) => p.id), "harness"].map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
        <select name="status" defaultValue={f.status ?? ""}>
          <option value="">Todos los estados</option>
          <option value="ok">ok</option><option value="error">error</option><option value="denied">denied</option>
        </select>
        <input name="tool" placeholder="Tool contiene…" defaultValue={f.tool ?? ""} />
        <button type="submit">Filtrar</button>
      </form>
      <EventsTable initial={events} query={query} limit={200} />
    </>
  );
}
