import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { listApprovals, type Approval } from "@/harness/approvals";
import { isConfigured } from "@/harness/db";
import { decide } from "@/harness/gateway";
import { findTool } from "@/harness/registry";
import { Empty, Note, PageHeader, Section } from "@/components/ui";
import { ago, fmtDate, panelAuthed, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aprobaciones" };
const NAME_COOKIE = "harness_name";

async function decideAction(formData: FormData) {
  "use server";
  if (!(await panelAuthed())) redirect("/login");
  const id = String(formData.get("id") ?? "");
  const decision = formData.get("decision") === "approve" ? "approve" : "reject";
  const by = String(formData.get("by") ?? "").trim().slice(0, 40);
  const note = String(formData.get("note") ?? "").trim().slice(0, 300) || undefined;
  if (!by) redirect("/aprobaciones?msg=" + encodeURIComponent("Escribí tu nombre para dejar registrado quién decide."));
  (await cookies()).set(NAME_COOKIE, by, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  const res = await decide(id, decision, by, findTool, note);
  redirect("/aprobaciones?msg=" + encodeURIComponent(res.message));
}

const show = (v: unknown) => (v === null || v === undefined ? "(vacío)" : typeof v === "string" ? v : JSON.stringify(v));
const LABEL: Record<string, string> = { pending: "pendiente", executing: "aplicando", executed: "aplicado", failed: "falló", rejected: "rechazado" };

function Changes({ a }: { a: Approval }) {
  if (!a.preview) return <pre>{JSON.stringify(a.input, null, 2)}</pre>;
  const hasBefore = a.preview.cambios.some((c) => c.antes !== undefined);
  return (
    <div className="tablewrap"><table>
      <thead><tr><th style={{ width: 120 }}>Campo</th>{hasBefore && <th>Antes</th>}<th>{hasBefore ? "Después" : "Valor"}</th></tr></thead>
      <tbody>{a.preview.cambios.map((c) => (
        <tr key={c.campo}><td className="mono">{c.campo}</td>{hasBefore && <td className="before">{show(c.antes)}</td>}<td className="after">{show(c.despues)}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  await requirePanel();
  const { msg } = await searchParams;
  const all = await listApprovals({ limit: 60 });
  const now = new Date().toISOString();
  const pending = all.filter((a) => a.status === "pending" && a.expires_at > now);
  const history = all.filter((a) => !pending.includes(a));
  const name = (await cookies()).get(NAME_COOKIE)?.value ?? "";
  return (
    <>
      <PageHeader title="Aprobaciones" sub="Cambios que un agente pidió hacer en un proyecto. Nada se aplica hasta que alguien del equipo lo aprueba acá." />
      {msg && <Note tone={/fall|incorrect|Escribí|venci|no se/i.test(msg) ? "warn" : "good"}>{msg}</Note>}
      {!isConfigured("PLATFORM_WRITE_DATABASE_URL") && <Note>Falta PLATFORM_WRITE_DATABASE_URL: los pedidos sobre Genesis Platform se pueden aprobar pero van a fallar al aplicarse.</Note>}
      {!pending.length && <Empty icon="check">No hay pedidos esperando aprobación.</Empty>}
      {pending.map((a) => (
        <div className="approval" key={a.id}>
          <h3>{a.preview?.titulo ?? a.tool}</h3>
          <div className="meta">Pedido por <b>{a.actor}</b> {ago(a.created_at)} · <span className="mono">{a.tool}</span> en {a.project} · vence el {fmtDate(a.expires_at)}</div>
          <Changes a={a} />
          <form action={decideAction}>
            <input type="hidden" name="id" value={a.id} />
            <input name="by" placeholder="Tu nombre" aria-label="Tu nombre" defaultValue={name} required maxLength={40} style={{ width: 150 }} />
            <input name="note" aria-label="Nota" placeholder="Nota (opcional, se le muestra al agente)" maxLength={300} />
            <button className="primary" type="submit" name="decision" value="approve">Aprobar y aplicar</button>
            <button className="danger" type="submit" name="decision" value="reject">Rechazar</button>
          </form>
        </div>
      ))}
      <Section title="Historial">
      {!history.length ? <Empty>Todavía no hay pedidos decididos.</Empty> : (
        <div className="tablewrap"><table>
          <thead><tr><th style={{ width: 150 }}>Pedido</th><th>Cambio</th><th style={{ width: 110 }}>Pidió</th><th style={{ width: 110 }}>Estado</th><th style={{ width: 130 }}>Decidió</th><th>Nota / error</th></tr></thead>
          <tbody>{history.map((a) => {
            const st = a.status === "pending" ? "vencido" : LABEL[a.status];
            return (
              <tr key={a.id}>
                <td className="mono">{fmtDate(a.created_at)}</td>
                <td>{a.preview?.titulo ?? a.tool}</td>
                <td>{a.actor}</td>
                <td><span className={`pill ${a.status === "pending" ? "" : a.status}`}>{st}</span></td>
                <td>{a.decided_by ?? "—"}</td>
                <td className={a.error ? "err" : ""} title={a.error ?? ""}>{a.error ?? a.decision_note ?? ""}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      </Section>
    </>
  );
}
