import { createHmac, timingSafeEqual } from "node:crypto";

function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Tokens del MCP. HARNESS_MCP_TOKENS="santi:token1,manu:token2" da un token por persona o agente
 * (el nombre queda como «actor» en el log). Sin ningún token configurado, el MCP rechaza todo.
 */
export function actorForToken(token: string | null): string | null {
  if (!token) return null;
  for (const pair of (process.env.HARNESS_MCP_TOKENS ?? "").split(",")) {
    const i = pair.indexOf(":");
    if (i < 1) continue;
    const name = pair.slice(0, i).trim(), value = pair.slice(i + 1).trim();
    if (value.length >= 16 && same(value, token)) return name;
  }
  return null;
}

export function bearer(req: Request): string | null {
  const h = req.headers.get("authorization") ?? "";
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : null;
}

export const PANEL_COOKIE = "harness_panel";

/** Valor de la cookie del panel: un HMAC de la contraseña, así la contraseña no viaja ni se guarda. */
export function panelCookieValue(): string | null {
  const pw = process.env.PANEL_PASSWORD;
  if (!pw || pw.length < 8) return null;
  return createHmac("sha256", pw).update("genesis-harness-panel-v1").digest("hex");
}

export function panelPasswordOk(input: string): boolean {
  const pw = process.env.PANEL_PASSWORD;
  return Boolean(pw && pw.length >= 8 && same(pw, input));
}

export function panelCookieOk(value: string | undefined): boolean {
  const expected = panelCookieValue();
  return Boolean(expected && value && same(expected, value));
}

/** Personas con token del MCP configurado (para la pantalla Conectar del panel). */
export function mcpPeople(): { name: string; token: string }[] {
  const out: { name: string; token: string }[] = [];
  for (const pair of (process.env.HARNESS_MCP_TOKENS ?? "").split(",")) {
    const i = pair.indexOf(":");
    if (i < 1) continue;
    const name = pair.slice(0, i).trim(), token = pair.slice(i + 1).trim();
    if (token.length >= 16) out.push({ name, token });
  }
  return out;
}
