import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Note } from "@/components/ui";
import { PANEL_COOKIE, panelCookieValue, panelPasswordOk } from "@/lib/auth";
import { panelAuthed } from "@/lib/panel";

export const metadata: Metadata = { title: "Entrar" };

async function login(formData: FormData) {
  "use server";
  const value = panelCookieValue();
  if (!value || !panelPasswordOk(String(formData.get("password") ?? ""))) redirect("/login?error=1");
  (await cookies()).set(PANEL_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  redirect("/");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await panelAuthed()) redirect("/");
  const { error } = await searchParams;
  const configured = Boolean(panelCookieValue());
  return (
    <div className="loginwrap">
      <div className="login">
        <div className="brand"><div className="logo">G</div><div>Genesis <span>Harness</span></div></div>
        <h1>Entrar al panel</h1>
        <p>Todos los proyectos de Genesis en un solo lugar.</p>
        {!configured && <Note>Falta configurar PANEL_PASSWORD (mínimo 8 caracteres) en las variables de entorno.</Note>}
        {error && configured && <Note tone="bad">Contraseña incorrecta. Probá de nuevo.</Note>}
        <form action={login}>
          <input type="password" name="password" placeholder="Contraseña" aria-label="Contraseña" autoComplete="current-password" autoFocus required />
          <button className="primary" type="submit">Entrar</button>
        </form>
      </div>
    </div>
  );
}
