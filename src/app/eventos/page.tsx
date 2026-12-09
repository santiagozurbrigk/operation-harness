import type { Metadata } from "next";
import { listEvents } from "@/harness/events";
import { PROJECTS } from "@/harness/projects";
import { Chip, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/panel";
import { EventsTable } from "../EventsTable";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Interacciones" };

const ESTADOS = [["", "Todas"], ["ok", "Correctas"], ["error", "Con error"], ["pending", "Esperan aprobación"], ["denied", "Rechazadas"]] as const;

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ project?: string; status?: string; tool?: string }> }) {
  await requirePanel();
  const f = await searchParams;
  const events = await listEvents({ project: f.project || undefined, status: f.status || undefined, tool: f.tool || undefined, limit: 200 });
  const qs = (over: Record<string, string>) => {
    const q = new URLSearchParams(Object.entries({ ...f, ...over }).filter(([, v]) => v) as [string, string][]).toString();
    return q;
  };
  return (
    <>
      <PageHeader title="Interacciones" sub="Cada llamada que pasó por el harness: quién, qué herramienta, contra qué proyecto y cómo terminó. Tocá una fila para ver qué se pidió y qué devolvió." />
      <div className="filters">
        <div className="chips">{ESTADOS.map(([v, l]) => <Chip key={v} href={`/eventos?${qs({ status: v })}`} on={(f.status ?? "") === v}>{l}</Chip>)}</div>
      </div>
      <form className="filters" method="get">
        {f.status && <input type="hidden" name="status" value={f.status} />}
        <select name="project" defaultValue={f.project ?? ""} aria-label="Proyecto">
          <option value="">Todos los proyectos</option>
          {PROJECTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value="harness">Harness</option>
        </select>
        <input name="tool" placeholder="Buscar herramienta…" aria-label="Herramienta" defaultValue={f.tool ?? ""} />
        <button type="submit">Filtrar</button>
        {(f.project || f.tool || f.status) && <a className="link" href="/eventos">Limpiar</a>}
      </form>
      <EventsTable initial={events} query={qs({})} limit={200} />
    </>
  );
}
