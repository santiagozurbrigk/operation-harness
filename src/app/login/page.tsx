import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PANEL_COOKIE, panelCookieValue, panelPasswordOk } from "@/lib/auth";

async function login(formData: FormData) {
  "use server";
  const value = panelCookieValue();
  if (!value || !panelPasswordOk(String(formData.get("password") ?? ""))) redirect("/login?error=1");
  (await cookies()).set(PANEL_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  redirect("/");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const configured = Boolean(panelCookieValue());
  return (
    <div className="login">
      <h1>Entrar al panel</h1>
      <p className="sub">Acceso del equipo de Genesis.</p>
      {!configured && <div className="note">Falta configurar PANEL_PASSWORD (mínimo 8 caracteres) en las variables de entorno.</div>}
      {error && configured && <div className="note">Contraseña incorrecta.</div>}
      <form action={login}>
        <input type="password" name="password" placeholder="Contraseña" autoFocus required />
        <button className="primary" type="submit">Entrar</button>
      </form>
    </div>
  );
}
