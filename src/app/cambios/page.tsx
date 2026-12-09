import type { Metadata } from "next";
import { repoChanges, type RepoChanges } from "@/harness/changes";
import { PROJECTS } from "@/harness/projects";
import { Chip, Empty, Note, PageHeader, Section } from "@/components/ui";
import { ago, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modificaciones" };

const DEPLOY: Record<string, [string, string]> = {
  success: ["ok", "publicado"], failure: ["error", "falló"], error: ["error", "falló"], inactive: ["", "reemplazado"],
  in_progress: ["pending", "en curso"], queued: ["pending", "en cola"], pending: ["pending", "pendiente"],
};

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
      <PageHeader title="Modificaciones" sub="Qué cambió en el código de cada proyecto y si está publicado. Se lee de GitHub y se refresca cada 5 minutos." />
      <div className="filters">
        <div className="chips">{withRepo.map((p) => <Chip key={p.id} href={`/cambios?proyecto=${p.id}`} on={p.id === current.id}>{p.name}</Chip>)}</div>
        {data && <a className="live off mono" href={`https://github.com/${data.repo}`} target="_blank" rel="noreferrer">{data.repo} ↗</a>}
      </div>
      {problem && <Note tone="bad">{problem}</Note>}
      {data?.avisos.map((a) => <Note key={a}>{a}</Note>)}
      {data && (
        <>
          <Section title="Deploys">
            {!data.deploys.length ? <Empty>Este repo no tiene deploys informados en GitHub.</Empty> : (
              <div className="tablewrap"><table>
                <thead><tr><th>Cuándo</th><th>Entorno</th><th>Commit</th><th>Estado</th><th>Dirección</th></tr></thead>
                <tbody>{data.deploys.map((d, i) => {
                  const [cls, label] = DEPLOY[d.estado] ?? ["", d.estado];
                  return (
                    <tr key={i}><td className="nowrap">{ago(d.fecha)}</td><td>{d.entorno}</td><td className="mono">{d.sha}</td>
                      <td><span className={`pill ${cls}`}>{label}</span></td>
                      <td>{d.url ? <a href={d.url} target="_blank" rel="noreferrer" className="link">{d.url.replace("https://", "")}</a> : ""}</td></tr>
                  );
                })}</tbody>
              </table></div>
            )}
          </Section>
          <Section title="Commits en la rama principal">
            {!data.commits.length ? <Empty>Sin commits para mostrar.</Empty> : (
              <div className="tablewrap"><table>
                <thead><tr><th>Cuándo</th><th>Commit</th><th>Mensaje</th><th>Autor</th></tr></thead>
                <tbody>{data.commits.map((c) => (
                  <tr key={c.sha}><td className="nowrap">{ago(c.fecha)}</td><td className="mono"><a href={c.url} target="_blank" rel="noreferrer" className="link">{c.sha}</a></td><td>{c.mensaje}</td><td className="nowrap">{c.autor}</td></tr>
                ))}</tbody>
              </table></div>
            )}
          </Section>
          <Section title="Pull requests">
            {!data.pull_requests.length ? <Empty>Sin pull requests.</Empty> : (
              <div className="tablewrap"><table>
                <thead><tr><th>Actualizado</th><th>N.º</th><th>Título</th><th>Estado</th><th>Autor</th></tr></thead>
                <tbody>{data.pull_requests.map((p) => (
                  <tr key={p.numero}><td className="nowrap">{ago(p.actualizado)}</td><td className="mono"><a href={p.url} target="_blank" rel="noreferrer" className="link">#{p.numero}</a></td><td>{p.titulo}</td>
                    <td><span className={`pill ${p.estado}`}>{p.estado}</span></td><td className="nowrap">{p.autor}</td></tr>
                ))}</tbody>
              </table></div>
            )}
          </Section>
        </>
      )}
    </>
  );
}
