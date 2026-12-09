-- Fase 4: reportes diarios guardados y eventos generados por tareas programadas. Idempotente.
create table if not exists public.harness_reports (
  day date primary key,
  created_at timestamptz not null default now(),
  generated_by text not null,
  data jsonb not null
);
alter table public.harness_reports enable row level security;

alter table public.harness_events drop constraint if exists harness_events_source_check;
alter table public.harness_events add constraint harness_events_source_check check (source in ('mcp','panel','webhook','github','vercel','cron'));

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'harness_app') then
    grant select, insert, update on public.harness_reports to harness_app;
    drop policy if exists harness_app_select on public.harness_reports;
    drop policy if exists harness_app_insert on public.harness_reports;
    drop policy if exists harness_app_update on public.harness_reports;
    create policy harness_app_select on public.harness_reports for select to harness_app using (true);
    create policy harness_app_insert on public.harness_reports for insert to harness_app with check (true);
    create policy harness_app_update on public.harness_reports for update to harness_app using (true) with check (true);
  end if;
end $$;
