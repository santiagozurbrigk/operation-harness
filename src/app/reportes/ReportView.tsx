import type { DailyReport, DayNumbers } from "@/harness/report";
import { Empty, Note, Section, Stat } from "@/components/ui";
import { money } from "@/lib/panel";

const LABELS: [keyof DayNumbers, string, boolean][] = [
  ["registros", "Registros", false], ["califican", "Califican", false], ["contactos_sdr", "Contactos del SDR", false],
  ["aplicaciones", "Aplicaciones", false], ["agendas", "Agendas", false], ["ventas", "Ventas", false],
  ["monto_vendido", "Vendido", true], ["cobrado", "Cobrado", true], ["clientes_nuevos", "Clientes nuevos", false],
];

export function ReportView({ r }: { r: DailyReport }) {
  return (
    <>
      {!r.dia_completo && <Note>El día todavía no terminó: son los números hasta el momento.</Note>}
      {r.avisos.map((a) => <Note key={a}>{a}</Note>)}
      <div className="stats">
        {LABELS.map(([k, label, isMoney]) => {
          const now = Number(r.numeros[k]), prev = Number(r.dia_anterior[k]), diff = now - prev;
          return (
            <Stat key={k} label={label} value={isMoney ? money(now) : now} tone={diff > 0 ? "up" : diff < 0 ? "down" : undefined}
              delta={diff === 0 ? "igual que el día anterior" : `${diff > 0 ? "+" : "−"}${isMoney ? money(Math.abs(diff)) : Math.abs(diff)} vs. día anterior`} />
          );
        })}
      </div>
      <Section title="Lanzamientos vigentes">
        {!r.lanzamientos_vigentes.length ? <Empty>No hay lanzamientos vigentes.</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th>Lanzamiento</th><th className="right">Registros</th><th className="right">Califican</th><th className="right">Aplicaron</th><th className="right">Ventas</th><th style={{ minWidth: 260 }}>Cobrado en cierres / meta</th></tr></thead>
            <tbody>{r.lanzamientos_vigentes.map((l) => {
              const pct = l.meta_de_cash ? Math.min(100, Math.round((l.cobrado_en_cierres / l.meta_de_cash) * 100)) : null;
              return (
                <tr key={l.id}>
                  <td>{l.nombre}<div className="mono mut">{l.id}</div></td>
                  <td className="right num">{l.registros}</td><td className="right num">{l.califican}</td><td className="right num">{l.aplicaron}</td><td className="right num">{l.ventas}</td>
                  <td>{money(l.cobrado_en_cierres)}{l.meta_de_cash ? ` de ${money(l.meta_de_cash)} (${pct}%)` : ""}
                    {pct !== null && <div className="bar"><i style={{ width: `${pct}%` }} /></div>}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </Section>
      <Section title="Alertas al generar el reporte">
        {!r.alertas.length ? <Empty icon="check">Sin alertas.</Empty> : (
          <div className="card pad0">
            {r.alertas.map((a) => (
              <div className="minialert" key={a.id}><span className={`pill ${a.severidad}`}>{a.severidad}</span><span className="t">{a.titulo}</span><span className="count">{a.cantidad}</span></div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
