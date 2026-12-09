import type { ActivityRow, ActivityType } from "@/harness/activity";
import { dayLabel, fmtTime } from "@/lib/panel";
import { Icon } from "./Icon";

export const TYPE_LABEL: Record<ActivityType, string> = { lead: "Leads", pago: "Cobros", cliente: "Clientes", campus: "Campus", formulario: "Formularios", tarea: "Tareas" };
const TYPE_ICON: Record<ActivityType, string> = { lead: "user", pago: "cash", cliente: "star", campus: "cap", formulario: "form", tarea: "task" };

const EVENT: Record<string, string> = {
  optin: "se registró", grupo: "entró al grupo", contacto: "fue contactado", dial: "recibió un llamado", sdr: "gestión del SDR",
  aplicacion: "aplicó", agenda: "agendó una llamada", llamada: "tuvo su llamada", venta: "compró", nota: "nota",
  cobro: "cobro registrado", cliente_nuevo: "es cliente nuevo", usuario_nuevo: "se sumó al campus",
  onboarding_enviado: "completó el onboarding", pre_clase: "completó el formulario pre-clase",
  tarea_creada: "tarea creada", tarea_completada: "tarea completada",
};
export const eventLabel = (e: string, tipo?: ActivityType) =>
  EVENT[e] ?? (tipo === "tarea" ? (e === "cambio" ? "se modificó" : `cambió ${e.replaceAll("_", " ")}`) : e.replaceAll("_", " "));

/** Línea de tiempo agrupada por día (calendario de Argentina). */
export function Feed({ rows, days = true }: { rows: ActivityRow[]; days?: boolean }) {
  const groups = days ? [...Map.groupBy(rows, (r) => dayLabel(r.at))] : [["", rows] as const];
  return (
    <>
      {groups.map(([label, items]) => (
        <div key={label}>
          {label && <div className="day">{label} · {items.length}</div>}
          <div className="feed">
            {items.map((r, i) => (
              <div className="item" key={i}>
                <div className={`ic ${r.tipo}`} title={TYPE_LABEL[r.tipo]}><Icon name={TYPE_ICON[r.tipo]} /></div>
                <div>
                  <div><span className="who">{r.titulo}</span> <span className="what">{eventLabel(r.evento, r.tipo)}</span></div>
                  {(r.detalle || r.quien || r.lanzamiento) && (
                    <div className="det">{[r.detalle, r.quien && `por ${r.quien}`, r.lanzamiento].filter(Boolean).join(" · ")}</div>
                  )}
                </div>
                <div className="time">{days ? fmtTime(r.at) : `${dayLabel(r.at) === "Hoy" ? "" : dayLabel(r.at) + " "}${fmtTime(r.at)}`}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
