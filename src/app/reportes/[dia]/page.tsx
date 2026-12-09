import Link from "next/link";
import { notFound } from "next/navigation";
import { getReport } from "@/harness/report";
import { fmtDate, requirePanel } from "@/lib/panel";
import { ReportView } from "../ReportView";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ dia: string }> }) {
  await requirePanel();
  const r = await getReport((await params).dia);
  if (!r) notFound();
  return (
    <>
      <p className="sub"><Link href="/reportes">← Reportes</Link></p>
      <h1>Reporte del {r.dia}</h1>
      <p className="sub">Guardado el {fmtDate(r.generado)}.</p>
      <ReportView r={r} />
    </>
  );
}
