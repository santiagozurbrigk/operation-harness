import { timingSafeEqual } from "node:crypto";
import { recordEvent } from "@/harness/events";
import { buildReport, saveReport, shiftDay, todayAR } from "@/harness/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tarea diaria (Vercel Cron): guarda el reporte del día que terminó. Vercel manda Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (secret.length < 16 || got.length !== want.length || !timingSafeEqual(got, want)) return Response.json({ error: "No autorizado" }, { status: 401 });

  const day = shiftDay(todayAR(), -1);
  const started = Date.now();
  const base = { source: "cron" as const, project: "harness" as const, actor: "tarea diaria", tool: "reporte_diario", kind: "read" as const };
  try {
    const report = await buildReport(day);
    await saveReport(report, "tarea diaria");
    await recordEvent({ ...base, status: "ok", duration_ms: Date.now() - started, input: { dia: day }, output: { numeros: report.numeros, alertas: report.alertas }, error: null });
    return Response.json({ ok: true, dia: day });
  } catch (e) {
    const error = (e as Error).message;
    await recordEvent({ ...base, status: "error", duration_ms: Date.now() - started, input: { dia: day }, output: null, error });
    return Response.json({ ok: false, error }, { status: 500 });
  }
}
