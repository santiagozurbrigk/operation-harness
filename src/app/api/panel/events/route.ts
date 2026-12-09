import { cookies } from "next/headers";
import { listEvents } from "@/harness/events";
import { PANEL_COOKIE, panelCookieOk } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!panelCookieOk((await cookies()).get(PANEL_COOKIE)?.value)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const p = new URL(req.url).searchParams;
  const events = await listEvents({
    project: p.get("project") || undefined, status: p.get("status") || undefined, tool: p.get("tool") || undefined,
    limit: Number(p.get("limit")) || 100,
  });
  return Response.json({ events });
}
