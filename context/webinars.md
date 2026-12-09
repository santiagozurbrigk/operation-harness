# Webinar System

Panel de tracking de webinars (producto que también se vende a clientes; cada instalación tiene su propio Supabase). Repo `santiagozurbrigk/webinar-system`. El harness lee la instalación de Genesis.

Responde cuánto costó cada registro, agenda y venta, y qué anuncio y qué landing los trajeron.

## Entidades

- **funnels, launches**: un lanzamiento vigente por funnel (`is_current`). `class_at` es la fecha de la clase.
- **leads, lead_launches**: registro por lanzamiento. `letter` (A–D) y `qualified` salen de las respuestas; `source` e `is_paid` del tracking (UTMs en `tracking`); `group_at` entrada al grupo; `applied_at` aplicación; `excluded_reason` lo saca de las métricas.
- **calls**: agendas (`status`: agendada/reagendada/cancelada; `attendance`: se_presento/no_show; `result`: cerro/no_cerro/seguimiento).
- **sales, payments, programs**: ventas y cobros.
- **landing_visits, landing_visit_log**: visitas por día, fuente y variante. **landing_tests***: tests A/B.
- **vsl_players, vsl_daily**: vTurb. **meta_cache**: respuestas de Meta Ads.
- **ingest_log, pending_events**: webhooks recibidos (GHL, Zapier, Make).

Las definiciones exactas de cada métrica están en `shared/definitions.ts` y `shared/metrics.ts` del repo (`repo_leer`).

## Tools

`webinars_lanzamientos`, `webinars_persona`, `webinars_esquema`, `webinars_sql`.
