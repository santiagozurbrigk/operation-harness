import { notFound } from "next/navigation";
import { getReport } from "@/harness/report";
import { Back, PageHeader } from "@/components/ui";
import { fmtDate, longDay, requirePanel } from "@/lib/panel";
import { ReportView } from "../ReportView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ dia: string }> }) {
  return { title: `Reporte ${(await params).dia}` };
}

export default async function ReportPage({ params }: { params: Promise<{ dia: string }> }) {
  await requirePanel();
  const r = await getReport((await params).dia);
  if (!r) notFound();
  return (
    <>
      <Back href="/reportes">Reportes</Back>
      <PageHeader title={`Reporte del ${longDay(r.dia)}`} sub={`Guardado el ${fmtDate(r.generado)}.`} />
      <ReportView r={r} />
    </>
  );
}
