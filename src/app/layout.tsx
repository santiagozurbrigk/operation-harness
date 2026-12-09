import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pendingCount } from "@/harness/approvals";
import { panelAuthed } from "@/lib/panel";
import { Icon } from "@/components/Icon";
import { Nav } from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Genesis Harness", template: "%s · Genesis Harness" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

function Brand() {
  return <Link href="/" className="brand"><div className="logo">G</div><div>Genesis <span>Harness</span></div></Link>;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await panelAuthed();
  if (!authed) return <html lang="es"><body>{children}</body></html>;
  const pending = await pendingCount().catch(() => 0);
  return (
    <html lang="es">
      <body>
        <div className="shell">
          <input type="checkbox" id="navtoggle" className="navtoggle" aria-hidden="true" tabIndex={-1} />
          <aside className="side">
            <Brand />
            <Nav pending={pending} />
            <div className="foot">
              <form action="/api/panel/logout" method="post"><button type="submit"><Icon name="logout" />Salir</button></form>
            </div>
          </aside>
          <label htmlFor="navtoggle" className="scrim" aria-hidden="true" />
          <div className="main">
            <div className="topbar"><label htmlFor="navtoggle" aria-label="Abrir menú"><Icon name="menu" /></label><Brand /></div>
            <div className="wrap">{children}</div>
          </div>
        </div>
      </body>
    </html>
  );
}
