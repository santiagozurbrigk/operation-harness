import type { Metadata } from "next";
import { headers } from "next/headers";
import { TOOLS } from "@/harness/registry";
import { Chip, Note, PageHeader, Section } from "@/components/ui";
import { mcpPeople } from "@/lib/auth";
import { requirePanel } from "@/lib/panel";
import { Copy } from "./Copy";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conectar Claude" };

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ quien?: string }> }) {
  await requirePanel();
  const people = mcpPeople();
  const { quien } = await searchParams;
  const me = people.find((p) => p.name === quien) ?? people[0];
  const h = await headers();
  const url = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/api/mcp`;
  const token = me?.token ?? "TU_TOKEN";
  const cmd = `claude mcp add --transport http --scope user genesis ${url} --header "Authorization: Bearer ${token}"`;
  const json = JSON.stringify({ mcpServers: { genesis: { type: "http", url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2);
  return (
    <>
      <PageHeader title="Conectar Claude" sub={`Cómo sumar el harness a tu Claude para que pueda consultar todos los proyectos. Le da ${TOOLS.length} herramientas; las de escritura siguen pidiendo aprobación en este panel.`} />
      {!me ? <Note tone="bad">No hay ningún token configurado. Cargá HARNESS_MCP_TOKENS en Vercel con la forma <code>nombre:token</code> (token de 16 caracteres o más) y redesplegá.</Note> : (
        <>
          {people.length > 1 && (
            <div className="filters"><span className="mut">¿Quién sos?</span>
              <div className="chips">{people.map((p) => <Chip key={p.name} href={`/conectar?quien=${encodeURIComponent(p.name)}`} on={p.name === me.name}>{p.name}</Chip>)}</div>
            </div>
          )}
          <Note>El token es personal: todo lo que haga Claude con él queda registrado a nombre de <b>{me.name}</b>. No lo compartas ni lo pegues en un chat.</Note>

          <Section title="Tus datos">
            <div className="card">
              <dl className="kv">
                <dt>Dirección</dt><dd><Copy value={url} /></dd>
                <dt>Token de {me.name}</dt><dd><Copy value={me.token} secret /></dd>
              </dl>
            </div>
          </Section>

          <Section title="Opción A · Desde la app de Claude (recomendada)">
            <div className="card">
              <ol className="steps">
                <li>Abrí la app de Claude y andá a <b>Settings → Connectors</b> (o, en la pestaña Code, el <b>+</b> junto al cuadro de texto → <b>Add connectors</b>).</li>
                <li>Elegí <b>Add custom connector</b>.</li>
                <li>En <b>Name</b> escribí <code>Genesis</code> y en <b>URL</b> pegá la dirección de arriba.</li>
                <li>En el tipo de acceso elegí <b>API key</b>, pegá tu token y en <b>Send as</b> elegí <b>Authorization: Bearer</b>.</li>
                <li>Guardá. Abrí una conversación nueva para que lo tome.</li>
              </ol>
              <p className="mut">Si el formulario no te ofrece la opción <b>API key</b>, usá la opción B.</p>
            </div>
          </Section>

          <Section title="Opción B · Con un comando">
            <div className="card">
              <ol className="steps">
                <li>En la pestaña <b>Code</b> de la app, abrí una sesión <b>local</b> (en tu computadora, no en la nube).</li>
                <li>Copiá este comando con el botón y corrélo en la terminal de tu computadora. Ya incluye tu token:</li>
              </ol>
              <Copy value={cmd} secret block label="Copiar comando" />
              <ol className="steps" start={3}>
                <li>Cerrá la app por completo y volvé a abrirla.</li>
              </ol>
              <details className="more-opt">
                <summary>¿No tenés el comando <code>claude</code>? Usá un archivo</summary>
                <p className="mut">Creá un archivo llamado <code>.mcp.json</code> en la carpeta del proyecto donde usás Claude, con este contenido. Claude te va a pedir permiso para usarlo la primera vez. No lo subas a GitHub: tiene tu token.</p>
                <Copy value={json} secret block label="Copiar contenido" />
              </details>
            </div>
          </Section>

          <Section title="Comprobá que funciona">
            <div className="card">
              <ol className="steps">
                <li>En una conversación escribí <code>/mcp</code>: tiene que aparecer <b>genesis</b> como conectado.</li>
                <li>Pedile: <i>«Usá genesis y decime qué hay que atender hoy»</i>.</li>
                <li>Volvé a este panel y abrí <a className="link" href="/eventos">Interacciones</a>: la llamada tiene que figurar a nombre de <b>{me.name}</b>.</li>
              </ol>
            </div>
          </Section>
        </>
      )}
    </>
  );
}
