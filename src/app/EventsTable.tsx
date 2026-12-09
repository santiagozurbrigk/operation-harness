"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export interface Row {
  id: string; created_at: string; source: string; project: string; actor: string; tool: string;
  kind: string; status: string; duration_ms: number; error: string | null;
}

const fmt = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const STATUS: Record<string, string> = { ok: "ok", error: "error", denied: "rechazada", pending: "espera aprobación" };
const dur = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** Tabla de interacciones que se refresca sola cada 5 segundos. */
export function EventsTable({ initial, query, limit }: { initial: Row[]; query: string; limit: number }) {
  const [rows, setRows] = useState(initial);
  const [stale, setStale] = useState(false);
  const router = useRouter();

  useEffect(() => setRows(initial), [initial]);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/panel/events?limit=${limit}${query ? "&" + query : ""}`, { cache: "no-store" });
        if (res.status === 401) return router.push("/login");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (alive) { setRows(data.events); setStale(false); }
      } catch { if (alive) setStale(true); }
    };
    const id = setInterval(tick, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [query, limit, router]);

  return (
    <>
      <div className="filters"><span className={`live ${stale ? "off" : ""}`} role="status"><i />{stale ? "Sin conexión, reintentando…" : "En vivo"}</span></div>
      {!rows.length ? <div className="empty">Todavía no hay interacciones con estos filtros.</div> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Cuándo</th><th>Herramienta</th><th>Proyecto</th><th>Quién</th><th>Resultado</th><th className="right">Duración</th></tr></thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="rowlink" tabIndex={0} onClick={() => router.push(`/eventos/${e.id}`)}
                  onKeyDown={(k) => { if (k.key === "Enter") router.push(`/eventos/${e.id}`); }}>
                  <td className="mono nowrap">{fmt.format(new Date(e.created_at))}</td>
                  <td><span className="mono">{e.tool}</span>{e.kind !== "read" && <> <span className={`pill ${e.kind}`}>escritura</span></>}
                    {e.error && <div className="err" title={e.error}>{e.error}</div>}</td>
                  <td>{e.project}</td>
                  <td className="nowrap">{e.actor} <span className="pill">{e.source}</span></td>
                  <td><span className={`pill ${e.status}`}>{STATUS[e.status] ?? e.status}</span></td>
                  <td className="mono right nowrap">{dur(e.duration_ms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
