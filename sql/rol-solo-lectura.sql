-- Rol de solo lectura para que el harness lea un proyecto. Correr en el SQL Editor de Supabase
-- de CADA proyecto que se conecta (platform, webinars, cerebro). Idempotente: se puede volver a correr
-- cuando se agregan tablas.
--
-- 1) Reemplazá CAMBIAR_ESTA_CLAVE por una clave larga generada (no la pegues en ningún chat).
-- 2) Si alguna tabla no debe ser visible para el harness, agregala a la lista `ocultas`.
-- 3) La conexión queda: postgresql://harness_ro.<ref-del-proyecto>:<clave>@<host-del-pooler>:6543/postgres
--    (Supabase → Connect → Transaction pooler, cambiando el usuario «postgres» por «harness_ro»).

do $$
declare
  clave text := 'CAMBIAR_ESTA_CLAVE';
  -- Tablas con credenciales o secretos: el harness no las ve.
  ocultas text[] := array['shopify_connections', 'crm_settings', 'settings', 'meta_ads_cache', 'meta_cache', 'admins'];
  t record;
begin
  if clave = 'CAMBIAR_ESTA_CLAVE' or length(clave) < 24 then
    raise exception 'Poné una clave propia de al menos 24 caracteres antes de correr este script.';
  end if;

  if not exists (select 1 from pg_roles where rolname = 'harness_ro') then
    execute format('create role harness_ro login password %L', clave);
  else
    execute format('alter role harness_ro login password %L', clave);
  end if;

  -- Aunque alguien le diera permisos de más, toda transacción de este rol arranca en solo lectura.
  alter role harness_ro set default_transaction_read_only = on;
  alter role harness_ro set statement_timeout = '20s';

  grant usage on schema public to harness_ro;
  revoke all on all tables in schema public from harness_ro;

  for t in
    select c.relname, c.relkind, c.relrowsecurity
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
  loop
    continue when t.relname = any (ocultas);
    execute format('grant select on public.%I to harness_ro', t.relname);
    -- Con RLS activado hace falta una política explícita de lectura para este rol.
    if t.relkind in ('r', 'p') and t.relrowsecurity then
      execute format('drop policy if exists harness_ro_select on public.%I', t.relname);
      execute format('create policy harness_ro_select on public.%I for select to harness_ro using (true)', t.relname);
    end if;
  end loop;
end $$;

-- Para desconectar el harness de este proyecto:
--   do $$ declare t record; begin
--     for t in select tablename from pg_policies where schemaname = 'public' and policyname = 'harness_ro_select' loop
--       execute format('drop policy harness_ro_select on public.%I', t.tablename); end loop; end $$;
--   revoke all on all tables in schema public from harness_ro; revoke usage on schema public from harness_ro;
--   drop role harness_ro;
