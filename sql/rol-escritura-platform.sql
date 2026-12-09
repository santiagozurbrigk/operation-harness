-- Rol de escritura ACOTADA para Genesis Platform (fase 3). Solo puede leer, crear y editar SOPs;
-- no puede borrar ni tocar ninguna otra tabla. El harness lo usa únicamente después de una
-- aprobación en el panel. Para habilitar otra acción se agrega acá el permiso mínimo que necesita.
--
-- Reemplazá CAMBIAR_ESTA_CLAVE por una clave larga propia (o un verificador SCRAM) antes de correrlo.
do $$
declare
  clave text := 'CAMBIAR_ESTA_CLAVE';
begin
  if clave = 'CAMBIAR_ESTA_CLAVE' or length(clave) < 24 then
    raise exception 'Poné una clave propia de al menos 24 caracteres antes de correr este script.';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'harness_rw') then
    execute format('create role harness_rw login password %L', clave);
  else
    execute format('alter role harness_rw login password %L', clave);
  end if;
  alter role harness_rw set statement_timeout = '20s';
  grant usage on schema public to harness_rw;
  revoke all on all tables in schema public from harness_rw;

  grant select, insert, update on public.sops to harness_rw;
  drop policy if exists harness_rw_select on public.sops;
  drop policy if exists harness_rw_insert on public.sops;
  drop policy if exists harness_rw_update on public.sops;
  create policy harness_rw_select on public.sops for select to harness_rw using (true);
  create policy harness_rw_insert on public.sops for insert to harness_rw with check (true);
  create policy harness_rw_update on public.sops for update to harness_rw using (true) with check (true);
end $$;
