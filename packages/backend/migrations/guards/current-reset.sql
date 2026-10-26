do $$
begin
  if exists (select from graphile_migrate.current where filename = 'current.sql') then
    raise exception 'The current migration changed since it was applied; running it again drops the app schemas with all content, users and OAuth clients'
      using hint = 'Back up the database, then run `rblocks provision --allow-schema-reset` or set PROVISION_ALLOW_SCHEMA_RESET=true for one deploy.';
  end if;
end
$$;
