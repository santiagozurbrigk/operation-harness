# Genesis Platform

Campus, formularios pre-clase y panel de superadmin. React + Vite + Supabase. Repo `genesisosecom-cmyk/genesis-platform`.

## Entidades principales

- **profiles**: usuarios del campus. `role`: `member` (alumno) o `superadmin`. `last_seen_at` es la última actividad.
- **clients**: ficha de cliente. `program` (Genesis Lite, Genesis OS, Fast Subscription…), `status`, `total_amount`, `installments_count`, `profile_id` (usuario del campus vinculado, se une por email), `closer_id`/`sdr_id` → `sales_reps`.
- **payments**: cuotas del cliente. Pagada si `paid_at` tiene fecha; vencida si `paid_at` es nulo y `due_date` ya pasó.
- **modules / module_sections / lessons / lesson_resources**: contenido del campus. **lesson_progress**: avance por usuario y lección.
- **launches**: lanzamientos (`clase-17-11`, `clase-15-12`, `evergreen-2026-q4`), cada uno de un **funnel** (`webinar`, `evergreen-organico`). `is_current` marca el vigente.
- **leads**: personas (email, teléfono, Instagram). **lead_launches**: el paso de un lead por un lanzamiento (`optin_at`, `source`, `variant`, `landing`, `segment`, `califica`, `stage`, `applied_at`, `agendo`, seguimiento del SDR). **lead_events**: historial.
- **sales_calls**: llamadas de venta (`status`: agendada/realizada…, `attendance`, `result`: `cerro`…, `amount_total`, `amount_collected`).
- **sales_reps**: SDRs y closers.
- **expenses, team_members, team_payouts, team_program_rates, client_team**: finanzas y comisiones.
- **sops**: procesos del negocio (`area`, `url` o `body`, `audience`).
- **tasks, task_phases, task_events**: tareas por funnel y lanzamiento.
- **landing_tests, landing_test_variants, landing_variants, landing_visits, landing_visit_log**: tests A/B y visitas de las landings.
- **vsl_players, vsl_daily**: métricas de vTurb por día.
- **content_weeks, content_pieces, content_metrics**: plan de contenido orgánico.
- **forms, form_responses, class_slots, onboarding_responses**: formularios pre-clase, agenda y onboarding.

## Tools

`platform_resumen_negocio`, `platform_buscar_persona`, `platform_persona`, `platform_lanzamientos`, `platform_actividad` (qué pasó en las últimas horas), `platform_alumnos`, `platform_sops`, y para todo lo demás `platform_esquema` + `platform_sql`.

Algunas tablas con credenciales (por ejemplo `shopify_connections`) no son legibles desde el harness a propósito.

## Escritura

`platform_sop_crear` y `platform_sop_actualizar` piden crear o editar un SOP. No se aplican al llamarlas: quedan pendientes hasta que una persona las aprueba en el panel del harness. Avisale al usuario que tiene que aprobar ahí y consultá el resultado con `harness_aprobacion`. Ninguna otra tabla se puede modificar.
