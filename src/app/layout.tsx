import type { Metadata } from "next";
import Link from "next/link";
import { panelAuthed } from "@/lib/panel";
import "./globals.css";

export const metadata: Metadata = { title: "Genesis Harness", robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await panelAuthed();
  return (
    <html lang="es">
      <body>
        <header className="top">
          <Link href="/" className="brand">Genesis <span>Harness</span></Link>
          {authed && (
            <nav>
              <Link href="/">Estado</Link>
              <Link href="/actividad">Actividad</Link>
              <Link href="/cambios">Modificaciones</Link>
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
