import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PANEL_COOKIE, panelCookieOk } from "./auth";

export async function panelAuthed(): Promise<boolean> {
  return panelCookieOk((await cookies()).get(PANEL_COOKIE)?.value);
}

export async function requirePanel(): Promise<void> {
  if (!(await panelAuthed())) redirect("/login");
}

const TZ = "America/Argentina/Buenos_Aires";

export function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(iso));
}

export function ago(iso: string | null): string {
  if (!iso) return "sin actividad";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86400)} d`;
}
