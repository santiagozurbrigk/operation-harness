import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function PageHeader({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="pagehead">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Section({ title, href, more, children }: { title: string; href?: string; more?: string; children: ReactNode }) {
  return (
    <section className="section">
      <div className="sectionhead"><h2>{title}</h2>{href && <Link href={href}>{more ?? "Ver todo"} →</Link>}</div>
      {children}
    </section>
  );
}

export function Note({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "good" | "bad" }) {
  return <div className={`note ${tone === "warn" ? "" : tone}`} role="status"><Icon name={tone === "good" ? "check" : "warn"} /><div>{children}</div></div>;
}

export function Empty({ children, icon = "inbox" }: { children: ReactNode; icon?: string }) {
  return <div className="empty"><Icon name={icon} />{children}</div>;
}

export function Stat({ label, value, delta, tone }: { label: string; value: ReactNode; delta?: string; tone?: "up" | "down" }) {
  return <div className="stat"><div className="l">{label}</div><div className="n">{value}</div>{delta && <div className={`d ${tone ?? ""}`}>{delta}</div>}</div>;
}

export function Chip({ href, on, children, count }: { href: string; on?: boolean; children: ReactNode; count?: number }) {
  return <Link href={href} className={`chip ${on ? "on" : ""}`} aria-current={on ? "true" : undefined}>{children}{count !== undefined && <span className="c">{count}</span>}</Link>;
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="back"><Icon name="arrowLeft" />{children}</Link>;
}
