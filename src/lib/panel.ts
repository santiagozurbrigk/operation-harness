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
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

export function ago(iso: string | null): string {
  if (!iso) return "sin actividad";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? "ayer" : `hace ${d} d`;
}

export function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

/** "Hoy", "Ayer" o "lunes 7 de diciembre", según el calendario de Argentina. */
export function dayLabel(iso: string): string {
  const d = new Date(iso), k = dayKey(d);
  if (k === dayKey(new Date())) return "Hoy";
  if (k === dayKey(new Date(Date.now() - 86400000))) return "Ayer";
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d);
}

/** "2026-12-08" → "lunes 8 de diciembre". */
export function longDay(day: string): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(day + "T12:00:00Z"));
}

export const money = (n: number) => "USD " + Math.round(n).toLocaleString("es-AR");
