-- Fase 3: pedidos de escritura que esperan aprobación humana en el panel. Idempotente.
create table if not exists public.harness_approvals (
  id uuid primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  project text not null,
  tool text not null,
  kind text not null check (kind in ('write','destructive')),
  actor text not null,
  input jsonb not null,
  preview jsonb,
  status text not null default 'pending' check (status in ('pending','executing','executed','failed','rejected')),
  decided_by text,
  decided_at timestamptz,
  decision_note text,
  result jsonb,
  error text
);
create index if not exists harness_approvals_status on public.harness_approvals (status, created_at desc);
alter table public.harness_approvals enable row level security;

-- Un pedido que queda esperando aprobación se registra en el log como «pending».
alter table public.harness_events drop constraint if exists harness_events_status_check;
alter table public.harness_events add constraint harness_events_status_check check (status in ('ok','error','denied','pending'));

-- El usuario de la app (si existe) lee, crea y actualiza pedidos; nunca borra.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'harness_app') then
    grant select, insert, update on public.harness_approvals to harness_app;
    drop policy if exists harness_app_select on public.harness_approvals;
    drop policy if exists harness_app_insert on public.harness_approvals;
    drop policy if exists harness_app_update on public.harness_approvals;
    create policy harness_app_select on public.harness_approvals for select to harness_app using (true);
    create policy harness_app_insert on public.harness_approvals for insert to harness_app with check (true);
    create policy harness_app_update on public.harness_approvals for update to harness_app using (true) with check (true);
  end if;
end $$;
