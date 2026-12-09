import type { Metadata } from "next";
import { NotConfiguredError } from "@/harness/db";
import { ACTIVITY_TYPES, platformActivity, type ActivityRow, type ActivityType } from "@/harness/activity";
import { Feed, TYPE_LABEL } from "@/components/Feed";
import { Chip, Empty, Note, PageHeader } from "@/components/ui";
import { requirePanel } from "@/lib/panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Actividad" };

const VENTANAS = [[24, "24 h"], [72, "3 días"], [168, "7 días"], [720, "30 días"]] as const;
const LIMITE = 300;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ tipo?: string; horas?: string }> }) {
  await requirePanel();
  const f = await searchParams;
  const tipo = ACTIVITY_TYPES.includes(f.tipo as ActivityType) ? (f.tipo as ActivityType) : undefined;
  const horas = VENTANAS.some(([h]) => String(h) === f.horas) ? Number(f.horas) : 24;
  let rows: ActivityRow[] = [];
  let problem: string | null = null;
  try {
    rows = await platformActivity({ horas, tipo, limite: LIMITE });
  } catch (e) {
    problem = e instanceof NotConfiguredError ? "Genesis Platform todavía no está conectada." : (e as Error).message;
  }
  const href = (h: number, t?: string) => `/actividad?horas=${h}${t ? `&tipo=${t}` : ""}`;
  const capped = rows.length === LIMITE;
  return (
    <>
      <PageHeader title="Actividad del negocio" sub="Lo que fue pasando en Genesis Platform: leads, cobros, clientes, campus, formularios y tareas. Se lee directo de la plataforma, sin modificarla.">
        <div className="chips" aria-label="Período">{VENTANAS.map(([h, l]) => <Chip key={h} href={href(h, tipo)} on={h === horas}>{l}</Chip>)}</div>
      </PageHeader>
      <div className="filters">
        <div className="chips" aria-label="Tipo">
          <Chip href={href(horas)} on={!tipo}>Todo</Chip>
          {ACTIVITY_TYPES.map((t) => <Chip key={t} href={href(horas, t)} on={t === tipo}>{TYPE_LABEL[t]}</Chip>)}
        </div>
        <span className="live off" style={{ marginLeft: "auto" }}>{rows.length} eventos</span>
      </div>
      {capped && <Note>Se muestran los {LIMITE} eventos más nuevos. Elegí un tipo o un período más corto para ver el resto.</Note>}
      {problem ? <Note tone="bad">{problem}</Note> : !rows.length ? <Empty>Sin actividad en este período.</Empty> : <Feed rows={rows} />}
    </>
  );
}
