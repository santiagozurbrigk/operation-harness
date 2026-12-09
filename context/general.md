# Genesis: mapa del negocio

Genesis vende programas de formación en ecommerce (Genesis Lite, Genesis OS, Genesis OG y Fast Subscription). Los clientes llegan por dos funnels: **webinar** (clases en vivo por lanzamiento, con tráfico pago de Meta) y **evergreen orgánico** (contenido).

## Proyectos

| Proyecto | Qué tiene | Cómo se lee |
|---|---|---|
| `platform` (Genesis Platform) | Campus de alumnos, CRM de leads y llamadas, clientes y cuotas, finanzas, SOPs, tareas, funnels, tests de landing, métricas de VSL | `platform_*`, `repo_*` |
| `webinars` (Webinar System) | Panel de tracking de webinars: registros, agendas, ventas y cobros por lanzamiento, anuncio y landing | `webinars_*`, `repo_*` |
| `agency` | Conocimiento en archivos: bases del negocio, avatar, SOPs y teoría, lanzamientos, landings, ventas, investigación, agentes | `repo_*` con `proyecto=agency` |
| `cerebro` (Cerebro Genesis) | Ecommerce y suscripciones | Todavía sin conectar |

## Cómo se cruzan

La clave común entre proyectos es el **email** de la persona (en minúsculas). `cliente_360` hace ese cruce.

Recorrido típico: registro en la landing de un lanzamiento (`lead` + `lead_launches`) → SDR califica → llamada de venta (`sales_calls`) → cierre → ficha de cliente (`clients`) con plan de cuotas (`payments`) → acceso al campus (`profiles`) → onboarding → avance en las lecciones (`lesson_progress`).

## Para empezar el día

`harness_alertas` dice qué necesita atención ahora y `harness_reporte` da los números del día (o de un día pasado) comparados con el anterior.

## Reglas

- Casi todo es de solo lectura; los pocos cambios posibles requieren aprobación humana en el panel. No inventes datos: si un proyecto no está conectado, decilo.
- Los montos están en USD salvo que la fila diga otra moneda.
- En totales, recalculá porcentajes con las sumas; no promedies porcentajes.
