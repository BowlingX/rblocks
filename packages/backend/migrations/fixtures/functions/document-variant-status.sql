create or replace function app_private.document_variant_status_trigger() returns trigger as $$
begin
  if NEW.content_hash is distinct from OLD.content_hash and OLD.status = 'published' then
    NEW.status := 'changed';
  end if;
  return NEW;
end;
$$ language plpgsql;
