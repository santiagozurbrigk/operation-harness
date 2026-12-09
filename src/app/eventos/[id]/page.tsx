import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/harness/events";
import { Back, PageHeader, Section } from "@/components/ui";
import { fmtDate, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Interacción" };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePanel();
  const e = await getEvent((await params).id);
  if (!e) notFound();
  return (
    <>
      <Back href="/eventos">Interacciones</Back>
      <PageHeader title={<><span className="mono" style={{ fontSize: 20 }}>{e.tool}</span> <span className={`pill ${e.status}`}>{e.status}</span></>} />
      <div className="card">
        <dl className="kv">
          <dt>Cuándo</dt><dd>{fmtDate(e.created_at)}</dd>
          <dt>Proyecto</dt><dd>{e.project}</dd>
          <dt>Quién</dt><dd>{e.actor} · vía {e.source}</dd>
          <dt>Tipo</dt><dd>{e.kind === "read" ? "lectura" : "escritura"}</dd>
          <dt>Duración</dt><dd>{e.duration_ms} ms</dd>
          {e.error && (<><dt>Error</dt><dd style={{ color: "var(--err)" }}>{e.error}</dd></>)}
        </dl>
      </div>
      <Section title="Qué se pidió"><pre>{JSON.stringify(e.input, null, 2)}</pre></Section>
      <Section title="Qué devolvió"><pre>{e.output == null ? "(sin salida)" : JSON.stringify(e.output, null, 2)}</pre></Section>
    </>
  );
}
