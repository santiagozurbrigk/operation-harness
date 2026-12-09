-- Log de todo lo que pasa por el harness. Idempotente.
create table if not exists public.harness_events (
  id uuid primary key,
  created_at timestamptz not null default now(),
  source text not null check (source in ('mcp','panel','webhook','github','vercel')),
  project text not null,
  actor text not null,
  tool text not null,
  kind text not null check (kind in ('read','write','destructive')),
  status text not null check (status in ('ok','error','denied')),
  duration_ms int not null default 0,
  input jsonb,
  output jsonb,
  error text
);
create index if not exists harness_events_created on public.harness_events (created_at desc);
create index if not exists harness_events_project on public.harness_events (project, created_at desc);

-- Solo el servidor del harness (conexión directa a Postgres) lee y escribe esta tabla.
alter table public.harness_events enable row level security;
