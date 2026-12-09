"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export interface Row {
  id: string; created_at: string; source: string; project: string; actor: string; tool: string;
  kind: string; status: string; duration_ms: number; error: string | null;
}

const fmt = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Tabla de eventos que se refresca sola cada 5 segundos. */
export function EventsTable({ initial, query, limit }: { initial: Row[]; query: string; limit: number }) {
  const [rows, setRows] = useState(initial);
  const [stale, setStale] = useState(false);
  const router = useRouter();

  useEffect(() => setRows(initial), [initial]);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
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

  if (!rows.length) return <div className="empty">Todavía no hay interacciones con estos filtros.</div>;
  return (
    <>
      <div className="filters"><span className="live">{stale ? "Sin conexión, reintentando…" : "En vivo · se actualiza cada 5 s"}</span></div>
      <table>
        <thead><tr><th>Cuándo</th><th>Proyecto</th><th>Tool</th><th>Quién</th><th>Estado</th><th>Duración</th><th>Error</th></tr></thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="link" onClick={() => router.push(`/eventos/${e.id}`)}>
              <td className="mono">{fmt.format(new Date(e.created_at))}</td>
              <td>{e.project}</td>
              <td className="mono">{e.tool}{e.kind !== "read" && <> <span className={`pill ${e.kind}`}>{e.kind}</span></>}</td>
              <td>{e.actor} <span className="pill">{e.source}</span></td>
              <td><span className={`pill ${e.status}`}>{e.status}</span></td>
              <td className="mono">{e.duration_ms} ms</td>
              <td className="err" title={e.error ?? ""}>{e.error ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
