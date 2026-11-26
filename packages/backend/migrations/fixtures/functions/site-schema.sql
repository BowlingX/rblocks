create or replace function app_private.record_site_schema(p_revision text) returns void
language plpgsql volatile as $$
declare
  v_previous text;
begin
  insert into app_private.site_schema as s (revision) values (p_revision)
  on conflict (id) do update set revision = excluded.revision, synced_at = now()
  returning old.revision into v_previous;
  if v_previous is distinct from p_revision then
    perform pg_notify('site_schema:changed', json_build_object('revision', p_revision)::text);
  end if;
end;
$$;

comment on function app_private.record_site_schema(text) is 'Stores the schema revision of a sync and announces it on `site_schema:changed` when it differs from the stored one.';
