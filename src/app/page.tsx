import type { Metadata } from "next";
import Link from "next/link";
import { platformActivity } from "@/harness/activity";
import { listApprovals } from "@/harness/approvals";
import { buildReport, todayAR } from "@/harness/report";
import { harnessStatus } from "@/harness/status";
import { Feed } from "@/components/Feed";
import { Icon } from "@/components/Icon";
import { Empty, Note, PageHeader, Section, Stat } from "@/components/ui";
import { ago, longDay, money, requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inicio" };

const safe = <T,>(p: Promise<T>) => p.then((v) => ({ v, e: null as string | null }), (e: Error) => ({ v: null as T | null, e: e.message }));

function delta(now: number, prev: number, isMoney = false) {
  const d = now - prev;
  if (d === 0) return { delta: "igual que ayer" };
  return { delta: `${d > 0 ? "+" : "−"}${isMoney ? money(Math.abs(d)) : Math.abs(d)} vs. ayer`, tone: (d > 0 ? "up" : "down") as "up" | "down" };
}

export default async function HomePage() {
  await requirePanel();
  const day = todayAR();
  const [report, activity, approvals, status] = await Promise.all([
    safe(buildReport(day)), safe(platformActivity({ horas: 24, limite: 8 })), safe(listApprovals({ status: "pending", limit: 5 })), safe(harnessStatus()),
  ]);
  const r = report.v;
  const now = new Date().toISOString();
  const pending = (approvals.v ?? []).filter((a) => a.expires_at > now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const hello = hour < 6 ? "Buenas noches" : hour < 13 ? "Buen día" : hour < 20 ? "Buenas tardes" : "Buenas noches";
  const urgent = r?.alertas.filter((a) => a.severidad === "alta").length ?? 0;
  return (
    <>
      <PageHeader title={hello} sub={<>{longDay(day)[0].toUpperCase() + longDay(day).slice(1)} · {r ? (urgent ? `${urgent} ${urgent === 1 ? "alerta urgente" : "alertas urgentes"}` : "sin alertas urgentes") : "resumen del negocio"}{pending.length ? ` · ${pending.length} ${pending.length === 1 ? "pedido espera" : "pedidos esperan"} tu aprobación` : ""}</>} />
      {report.e && <Note tone="bad">No se pudieron leer los números de hoy: {report.e}</Note>}
      {pending.length > 0 && (
        <Note>
          <b>{pending.length === 1 ? "Hay un cambio esperando aprobación" : `Hay ${pending.length} cambios esperando aprobación`}:</b>{" "}
          {pending.map((a) => a.preview?.titulo ?? a.tool).join(" · ")}. <Link href="/aprobaciones" className="link">Revisar →</Link>
        </Note>
      )}
      {r && (
        <div className="stats">
          <Stat label="Registros hoy" value={r.numeros.registros} {...delta(r.numeros.registros, r.dia_anterior.registros)} />
          <Stat label="Califican" value={r.numeros.califican} {...delta(r.numeros.califican, r.dia_anterior.califican)} />
          <Stat label="Agendas" value={r.numeros.agendas} {...delta(r.numeros.agendas, r.dia_anterior.agendas)} />
          <Stat label="Ventas" value={r.numeros.ventas} {...delta(r.numeros.ventas, r.dia_anterior.ventas)} />
          <Stat label="Cobrado" value={money(r.numeros.cobrado)} {...delta(r.numeros.cobrado, r.dia_anterior.cobrado, true)} />
        </div>
      )}
      <div className="cols">
        <div>
          {r && r.lanzamientos_vigentes.length > 0 && (
            <Section title="Lanzamientos vigentes" href="/reportes" more="Ver reporte">
              <div className="grid">
                {r.lanzamientos_vigentes.map((l) => {
                  const pct = l.meta_de_cash ? Math.min(100, Math.round((l.cobrado_en_cierres / l.meta_de_cash) * 100)) : null;
                  return (
                    <div className="card" key={l.id}>
                      <h3>{l.nombre}</h3>
                      <div className="mut mono">{l.id}</div>
                      <div className="rows">
                        <div><span>Registros</span><span className="num">{l.registros}</span></div>
                        <div><span>Califican</span><span className="num">{l.califican}</span></div>
                        <div><span>Aplicaron</span><span className="num">{l.aplicaron}</span></div>
                        <div><span>Ventas</span><span className="num">{l.ventas}</span></div>
                        <div><span>Cobrado</span><span className="num">{money(l.cobrado_en_cierres)}{l.meta_de_cash ? ` de ${money(l.meta_de_cash)}` : ""}</span></div>
                      </div>
                      {pct !== null && <><div className="bar" role="img" aria-label={`${pct}% de la meta de cash`}><i style={{ width: `${pct}%` }} /></div><div className="mut" style={{ fontSize: 12, marginTop: 6 }}>{pct}% de la meta</div></>}
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
          <Section title="Última actividad" href="/actividad">
            {activity.e ? <Note tone="bad">{activity.e}</Note> : !activity.v?.length ? <Empty>Sin actividad en las últimas 24 horas.</Empty> : <Feed rows={activity.v} days={false} />}
          </Section>
        </div>
        <div>
          <Section title="Para atender" href="/alertas">
            {!r ? <Empty>Sin datos.</Empty> : !r.alertas.length ? <Empty icon="check">Nada para atender.</Empty> : (
              <div className="card pad0">
                {r.alertas.map((a) => (
                  <Link href="/alertas" className="minialert" key={a.id}>
                    <span className={`dot ${a.severidad === "alta" ? "err" : a.severidad === "media" ? "warn" : ""}`} />
                    <span className="t">{a.titulo}</span><span className="count">{a.cantidad}</span>
                  </Link>
                ))}
              </div>
            )}
          </Section>
          <Section title="Proyectos" href="/proyectos" more="Ver estado">
            {!status.v ? <Note tone="bad">{status.e}</Note> : (
              <div className="card pad0">
                {status.v.projects.map((p) => {
                  const bad = (p.db.applies && p.db.configured && !p.db.ok) || (p.repo.applies && !p.repo.ok);
                  const warn = p.db.applies && !p.db.configured;
                  return (
                    <Link href="/proyectos" className="minialert" key={p.id}>
                      <span className={`dot ${bad ? "err" : warn ? "warn" : "ok"}`} />
                      <span className="t">{p.name}</span><span className="mut" style={{ fontSize: 12.5 }}>{p.calls_24h ? `${p.calls_24h} llamadas · ${ago(p.last_event_at)}` : "sin uso hoy"}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </Section>
          <Section title="Atajos">
            <div className="chips">
              <Link className="chip" href="/reportes"><Icon name="chart" />Reporte de hoy</Link>
              <Link className="chip" href="/eventos"><Icon name="list" />Interacciones</Link>
              <Link className="chip" href="/cambios"><Icon name="code" />Modificaciones</Link>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
