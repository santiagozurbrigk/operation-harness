# Genesis Harness

Servidor MCP + panel que da acceso de solo lectura a todos los proyectos de Genesis. Leé `README.md` para la arquitectura.

## Reglas

- **Escritura solo con aprobación humana.** Una tool `kind: "write"` nunca se ejecuta al llamarla: el gateway crea un pedido y solo `decide()` (desde el panel) corre `run`. No agregar atajos que apliquen cambios sin ese paso, y dar al rol `harness_rw` el permiso mínimo que cada acción nueva necesite.
- **Toda tool pasa por `execute()` de `src/harness/gateway.ts`.** Nunca llamar a `tool.run` directo: se pierde el log.
- **Nunca pedir ni mostrar claves en el chat** ni subir `.env*`. Las claves van en Vercel o en `.env.local`.
- Las consultas a bases de proyectos usan `ro` / `readOnly` / `freeSelect` de `src/harness/db.ts`; no abrir conexiones por fuera.
- Antes de escribir SQL contra un proyecto, verificar las columnas en su esquema real (cambia seguido).
- Next.js de esta versión tiene cambios respecto de versiones anteriores: ver `AGENTS.md`.
- Textos del panel y de las tools en español rioplatense.

## Comandos

`npm run dev`, `npm run typecheck`, `npm test` (con `TEST_DATABASE_URL` corre también las pruebas de base), `npm run build`.
