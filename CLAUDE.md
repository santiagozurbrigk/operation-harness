# Genesis Harness

Servidor MCP + panel que da acceso de solo lectura a todos los proyectos de Genesis. Leé `README.md` para la arquitectura.

## Reglas

- **Solo lectura.** Ninguna tool modifica un proyecto. Una tool de escritura no se habilita sin el flujo de aprobación (fase 3).
- **Toda tool pasa por `execute()` de `src/harness/gateway.ts`.** Nunca llamar a `tool.run` directo: se pierde el log.
- **Nunca pedir ni mostrar claves en el chat** ni subir `.env*`. Las claves van en Vercel o en `.env.local`.
- Las consultas a bases de proyectos usan `ro` / `readOnly` / `freeSelect` de `src/harness/db.ts`; no abrir conexiones por fuera.
- Antes de escribir SQL contra un proyecto, verificar las columnas en su esquema real (cambia seguido).
- Next.js de esta versión tiene cambios respecto de versiones anteriores: ver `AGENTS.md`.
- Textos del panel y de las tools en español rioplatense.

## Comandos

`npm run dev`, `npm run typecheck`, `npm test` (con `TEST_DATABASE_URL` corre también las pruebas de base), `npm run build`.
