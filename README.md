# Genesis Harness

Repo: `santiagozurbrigk/operation-harness` · Producción: https://genesis-harness.vercel.app

Un solo punto de acceso a todos los proyectos de Genesis, con dos caras:

- **Servidor MCP** (`/api/mcp`): Claude y cualquier agente consultan todos los proyectos con contexto de cada uno.
- **Panel** (`/`): estado de cada proyecto, actividad del negocio, modificaciones de código y deploys, cada interacción que pasó por el harness (quién, qué, entrada, salida, error) y el catálogo de tools.

Casi todo es **solo lectura**. Las pocas tools de escritura no aplican nada por sí solas: dejan un pedido que una persona aprueba o rechaza en el panel (pestaña Aprobaciones).

## Proyectos

| Id | Proyecto | Base | Repo |
|---|---|---|---|
| `platform` | Genesis Platform (campus, CRM, clientes, pagos, SOPs) | Supabase propio | `genesisosecom-cmyk/genesis-platform` |
| `webinars` | Webinar System (tracking de webinars) | Supabase propio | `santiagozurbrigk/webinar-system` |
| `agency` | Conocimiento en archivos (bases, SOPs, lanzamientos, funnels) | no tiene | `santiagozurbrigk/agency` |
| `cerebro` | Cerebro Genesis (ecommerce y suscripciones) | pendiente | `manudomzz/cerebro-genesis` |

## Tools

- **Cruzadas:** `cliente_360` (todo sobre un email en todos los proyectos), `harness_estado`, `harness_contexto`, `harness_aprobacion` (estado de un pedido de cambio), `harness_alertas` (qué necesita atención), `harness_reporte` (reporte de un día).
- **Escritura con aprobación:** `platform_sop_crear`, `platform_sop_actualizar`.
- **platform:** `platform_resumen_negocio`, `platform_buscar_persona`, `platform_persona`, `platform_lanzamientos`, `platform_actividad`, `platform_alumnos`, `platform_sops`, `platform_esquema`, `platform_sql`.
- **webinars:** `webinars_lanzamientos`, `webinars_persona`, `webinars_esquema`, `webinars_sql`.
- **Repos de cualquier proyecto:** `repo_listar`, `repo_leer`, `repo_buscar`, `repo_cambios` (commits, PRs y deploys).

El contexto de cada proyecto está en `context/*.md` y se sirve como resource (`genesis://contexto/<id>`) y con `harness_contexto`.

## Cómo está armado

```
src/harness/
  gateway.ts        único punto de ejecución: valida, aplica permisos, mide y registra
  events.ts         log de interacciones (tabla harness_events; en memoria si no hay base)
  db.ts             conexiones de solo lectura (transacción READ ONLY + cursor para SQL libre)
  registry.ts       lista de tools
  projects.ts       proyectos y sus variables de entorno
  adapters/         un archivo por proyecto + cross.ts (cruces) + repos.ts (GitHub)
src/app/            panel y /api/mcp
context/            contexto de cada proyecto, escrito para la IA
sql/rol-solo-lectura.sql        rol harness_ro para cada proyecto
supabase/migrations/            base propia del harness
```

Seguridad de lectura, en capas: rol `harness_ro` con solo `SELECT` y transacciones de solo lectura por defecto; cada consulta corre en `BEGIN READ ONLY` con `ROLLBACK`; el SQL libre se abre como cursor (Postgres solo acepta `SELECT`), una consulta por llamada, 200 filas y 15 s como máximo. Las tablas con credenciales quedan fuera del rol.

## Puesta en marcha

1. **Base del harness:** crear un proyecto de Supabase y correr `supabase/migrations/0001_harness_events.sql`. Su conexión va en `HARNESS_DATABASE_URL`.
2. **Cada proyecto con base** (platform, webinars): correr `sql/rol-solo-lectura.sql` en su SQL Editor con una clave propia, y cargar la conexión de `harness_ro` en `PLATFORM_DATABASE_URL` / `WEBINARS_DATABASE_URL`.
3. **GitHub:** token fine-grained de solo lectura (Contents: Read-only) sobre los repos → `GITHUB_TOKEN`.
4. **Acceso:** `HARNESS_MCP_TOKENS` (un token por persona o agente) y `PANEL_PASSWORD`.
5. **Deploy:** importar el repo en Vercel con esas variables (ver `.env.example`).

### Conectar Claude Code

```bash
claude mcp add --transport http genesis https://TU-DOMINIO/api/mcp --header "Authorization: Bearer TU_TOKEN"
```

## Desarrollo

```bash
npm install
npm run dev          # panel y MCP en http://localhost:3000
npm run typecheck
TEST_DATABASE_URL=postgresql://... npm test   # sin la variable, las pruebas de base se saltean
```

## Agregar una tool

Definirla con `defineTool` en el adapter del proyecto (nombre `<proyecto>_<qué>`, `kind: "read"`, descripción que le sirva a un agente para decidir cuándo usarla) y listo: el registro, el MCP, el log y el panel la toman solos. Si cambia lo que un proyecto ofrece, actualizar su `context/<id>.md`.

## Qué sigue

- **Fase 2 (hecha, por lectura):** la actividad del negocio se lee de las tablas que Platform ya escribe (`src/harness/activity.ts`) y los commits, PRs y deploys se leen de GitHub (`src/harness/changes.ts`). No hay webhooks ni triggers en los proyectos: nada que instalar ni que pueda romper un proyecto.
- **Fase 3 (hecha):** escritura con aprobación. Una tool `kind: "write"` define `preview` (qué va a cambiar, con antes y después) y `run` (aplica). El gateway nunca la ejecuta al llamarla: crea un pedido en `harness_approvals`; al aprobar en el panel se toma el pedido de forma atómica (no se ejecuta dos veces) y recién ahí corre `run`. Los pedidos vencen a las 72 h. La conexión de escritura (`PLATFORM_WRITE_DATABASE_URL`, rol `harness_rw` de `sql/rol-escritura-platform.sql`) solo tiene permiso sobre las tablas de las acciones habilitadas: hoy, leer, crear y editar `sops`.
- **Fase 4 (hecha):** alertas y reporte diario. `src/harness/alerts.ts` tiene las reglas (una consulta de lectura por regla, con su umbral a la vista); `src/harness/report.ts` arma el reporte de un día de calendario de Argentina y lo compara con el anterior. Una tarea de Vercel Cron (`/api/cron/diario`, protegida con `CRON_SECRET`) guarda cada mañana el reporte del día cerrado en `harness_reports`. Son reglas fijas, sin modelo de lenguaje: los agentes las consumen por el MCP.
- **Próximas acciones de escritura:** tareas y alta de alumnos pasan por funciones de Platform que exigen un usuario superadmin; hay que exponerlas para el harness antes de sumarlas.
- **Cerebro Genesis:** adapter `cerebro_*` y sección de suscripciones en `cliente_360`.
