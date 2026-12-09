"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

const GROUPS: { title: string; items: { href: string; label: string; icon: string; badge?: "approvals" }[] }[] = [
  { title: "Negocio", items: [
    { href: "/", label: "Inicio", icon: "home" },
    { href: "/alertas", label: "Alertas", icon: "bell" },
    { href: "/reportes", label: "Reportes", icon: "chart" },
    { href: "/actividad", label: "Actividad", icon: "pulse" },
  ] },
  { title: "Harness", items: [
    { href: "/aprobaciones", label: "Aprobaciones", icon: "check", badge: "approvals" },
    { href: "/eventos", label: "Interacciones", icon: "list" },
    { href: "/herramientas", label: "Herramientas", icon: "tool" },
    { href: "/conectar", label: "Conectar Claude", icon: "external" },
  ] },
  { title: "Proyectos", items: [
    { href: "/proyectos", label: "Estado", icon: "server" },
    { href: "/cambios", label: "Modificaciones", icon: "code" },
  ] },
];

export function Nav({ pending }: { pending: number }) {
  const path = usePathname();
  const close = () => { const t = document.getElementById("navtoggle") as HTMLInputElement | null; if (t) t.checked = false; };
  return (
    <nav aria-label="Secciones">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="navgroup">{g.title}</div>
          {g.items.map((i) => {
            const on = i.href === "/" ? path === "/" : path.startsWith(i.href);
            return (
              <Link key={i.href} href={i.href} className={`navlink ${on ? "on" : ""}`} aria-current={on ? "page" : undefined} onClick={close}>
                <Icon name={i.icon} />{i.label}
                {i.badge === "approvals" && pending > 0 && <span className="badge" title={`${pending} pedidos esperando aprobación`}>{pending}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
