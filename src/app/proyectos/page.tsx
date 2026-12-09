import type { Metadata } from "next";
import { eventsPersistent, listEvents } from "@/harness/events";
import { harnessStatus } from "@/harness/status";
import { Note, PageHeader, Section } from "@/components/ui";
import { ago, requirePanel } from "@/lib/panel";
import { EventsTable } from "../EventsTable";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estado de los proyectos" };

export default async function StatusPage() {
  await requirePanel();
  const [status, events] = await Promise.all([harnessStatus(), listEvents({ limit: 15 })]);
  return (
    <>
      <PageHeader title="Estado de los proyectos" sub="Qué proyectos están conectados al harness y cómo vienen respondiendo." />
      {!eventsPersistent() && <Note>El registro está en memoria (falta HARNESS_DATABASE_URL): las interacciones se pierden en cada deploy o reinicio.</Note>}
      {!status.github_token && <Note>Sin GITHUB_TOKEN: solo se leen repos públicos, sin búsqueda dentro del contenido y con un límite bajo de pedidos.</Note>}
      <div className="grid">
        {status.projects.map((p) => {
          const dbState = !p.db.applies ? null : !p.db.configured ? "warn" : p.db.ok ? "ok" : "err";
          const repoState = !p.repo.applies ? null : p.repo.ok ? "ok" : "err";
          const overall = [dbState, repoState].includes("err") ? "err" : [dbState, repoState].includes("warn") ? "warn" : "ok";
          return (
            <div className="card" key={p.id}>
              <h3><span className={`dot ${overall}`} />{p.name}</h3>
              <div className="desc">{p.summary}</div>
              <div className="rows">
                <div><span>Base de datos</span>
                  <span title={p.db.error ?? ""}>{!p.db.applies ? "no tiene" : !p.db.configured ? "sin conectar" : p.db.ok ? `conectada · ${p.db.ms} ms` : "con error"}</span></div>
                <div><span>Repo</span>
                  <span title={p.repo.error ?? p.repo.name ?? ""}>{!p.repo.applies ? "—" : p.repo.ok ? `accesible · ${p.repo.ms} ms` : "sin acceso"}</span></div>
                <div><span>Llamadas (24 h)</span><span>{p.calls_24h}{p.errors_24h ? ` · ${p.errors_24h} con error` : ""}</span></div>
                <div><span>Latencia media</span><span>{p.avg_ms_24h != null ? `${p.avg_ms_24h} ms` : "—"}</span></div>
                <div><span>Última interacción</span><span>{ago(p.last_event_at)}</span></div>
              </div>
            </div>
          );
        })}
      </div>
      <Section title="Últimas interacciones" href="/eventos">
        <EventsTable initial={events} query="" limit={15} />
      </Section>
    </>
  );
}
