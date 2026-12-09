import type { Metadata } from "next";
import Link from "next/link";
import { pendingCount } from "@/harness/approvals";
import { panelAuthed } from "@/lib/panel";
import "./globals.css";

export const metadata: Metadata = { title: "Genesis Harness", robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await panelAuthed();
  const pending = authed ? await pendingCount().catch(() => 0) : 0;
  return (
    <html lang="es">
      <body>
        <header className="top">
          <Link href="/" className="brand">Genesis <span>Harness</span></Link>
          {authed && (
            <nav>
              <Link href="/">Estado</Link>
              <Link href="/alertas">Alertas</Link>
              <Link href="/reportes">Reportes</Link>
              <Link href="/actividad">Actividad</Link>
              <Link href="/cambios">Modificaciones</Link>
              <Link href="/aprobaciones">Aprobaciones{pending > 0 && <span className="badge">{pending}</span>}</Link>
              <Link href="/eventos">Interacciones</Link>
              <Link href="/herramientas">Herramientas</Link>
            </nav>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
