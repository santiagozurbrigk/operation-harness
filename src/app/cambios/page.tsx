import Link from "next/link";
import { repoChanges, type RepoChanges } from "@/harness/changes";
import { PROJECTS } from "@/harness/projects";
import { ago, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";

const DEPLOY: Record<string, string> = { success: "ok", failure: "error", error: "error", inactive: "", in_progress: "denied", queued: "denied", pending: "denied" };
const PR: Record<string, string> = { mergeado: "ok", abierto: "denied", borrador: "", cerrado: "error" };

export default async function ChangesPage({ searchParams }: { searchParams: Promise<{ proyecto?: string }> }) {
  await requirePanel();
  const withRepo = PROJECTS.filter((p) => p.repoEnv);
  const { proyecto } = await searchParams;
  const current = withRepo.find((p) => p.id === proyecto) ?? withRepo[0];
  let data: RepoChanges | null = null;
  let problem: string | null = null;
  try { data = await repoChanges(current.id); } catch (e) { problem = (e as Error).message; }
  return (
    <>
      <h1>Modificaciones</h1>
      <p className="sub">Qué cambió en el código de cada proyecto y si está desplegado. Se lee de GitHub; los datos se refrescan cada 5 minutos.</p>
      <div className="filters">
        {withRepo.map((p) => (
          <Link key={p.id} href={`/cambios?proyecto=${p.id}`} className="pill" style={p.id === current.id ? { color: "var(--text)", borderColor: "var(--acc)" } : undefined}>{p.name}</Link>
        ))}
        {data && <span className="live">{data.repo}</span>}
      </div>
      {problem && <div className="note">{problem}</div>}
      {data?.avisos.map((a) => <div className="note" key={a}>{a}</div>)}
      {data && (
        <>
          <h2>Deploys</h2>
          {!data.deploys.length ? <div className="empty">Este repo no tiene deploys informados en GitHub.</div> : (
            <table>
              <thead><tr><th style={{ width: 130 }}>Cuándo</th><th>Entorno</th><th style={{ width: 90 }}>Commit</th><th style={{ width: 130 }}>Estado</th><th>URL</th></tr></thead>
              <tbody>{data.deploys.map((d, i) => (
                <tr key={i}><td>{ago(d.fecha)}</td><td>{d.entorno}</td><td className="mono">{d.sha}</td>
                  <td><span className={`pill ${DEPLOY[d.estado] ?? ""}`}>{d.estado}</span></td>
                  <td>{d.url ? <a href={d.url} target="_blank" rel="noreferrer" style={{ color: "var(--acc)" }}>{d.url.replace("https://", "")}</a> : ""}</td></tr>
              ))}</tbody>
            </table>
          )}
          <h2>Commits en la rama principal</h2>
          {!data.commits.length ? <div className="empty">Sin commits para mostrar.</div> : (
            <table>
              <thead><tr><th style={{ width: 130 }}>Cuándo</th><th style={{ width: 90 }}>Commit</th><th>Mensaje</th><th style={{ width: 160 }}>Autor</th></tr></thead>
              <tbody>{data.commits.map((c) => (
                <tr key={c.sha}><td>{ago(c.fecha)}</td><td className="mono"><a href={c.url} target="_blank" rel="noreferrer" style={{ color: "var(--acc)" }}>{c.sha}</a></td><td>{c.mensaje}</td><td>{c.autor}</td></tr>
              ))}</tbody>
            </table>
          )}
          <h2>Pull requests</h2>
          {!data.pull_requests.length ? <div className="empty">Sin pull requests.</div> : (
            <table>
              <thead><tr><th style={{ width: 130 }}>Actualizado</th><th style={{ width: 70 }}>N.º</th><th>Título</th><th style={{ width: 110 }}>Estado</th><th style={{ width: 160 }}>Autor</th></tr></thead>
              <tbody>{data.pull_requests.map((p) => (
                <tr key={p.numero}><td>{ago(p.actualizado)}</td><td className="mono"><a href={p.url} target="_blank" rel="noreferrer" style={{ color: "var(--acc)" }}>{p.numero}</a></td><td>{p.titulo}</td>
                  <td><span className={`pill ${PR[p.estado] ?? ""}`}>{p.estado}</span></td><td>{p.autor}</td></tr>
              ))}</tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
