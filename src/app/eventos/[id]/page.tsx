import Link from "next/link";
import { notFound } from "next/navigation";
import { getEvent } from "@/harness/events";
import { fmtDate, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePanel();
  const e = await getEvent((await params).id);
  if (!e) notFound();
  return (
    <>
      <p className="sub"><Link href="/eventos">← Interacciones</Link></p>
      <h1><code>{e.tool}</code> <span className={`pill ${e.status}`}>{e.status}</span></h1>
      <dl className="kv" style={{ marginTop: 16 }}>
        <dt>Cuándo</dt><dd>{fmtDate(e.created_at)}</dd>
        <dt>Proyecto</dt><dd>{e.project}</dd>
        <dt>Quién</dt><dd>{e.actor} · vía {e.source}</dd>
        <dt>Tipo</dt><dd>{e.kind}</dd>
        <dt>Duración</dt><dd>{e.duration_ms} ms</dd>
        {e.error && (<><dt>Error</dt><dd style={{ color: "var(--err)" }}>{e.error}</dd></>)}
      </dl>
      <h2>Entrada</h2>
      <pre>{JSON.stringify(e.input, null, 2)}</pre>
      <h2>Salida</h2>
      <pre>{e.output == null ? "(sin salida)" : JSON.stringify(e.output, null, 2)}</pre>
    </>
  );
}
