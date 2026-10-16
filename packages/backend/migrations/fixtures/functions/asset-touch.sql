create or replace function app_private.tg__asset_touch() returns trigger as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(app_public.current_user_id(), new.updated_by);
  if (new.alt_text, new.caption, new.watermark, new.watermark_position, new.tags, new.custom_metadata)
    is distinct from (old.alt_text, old.caption, old.watermark, old.watermark_position, old.tags, old.custom_metadata)
  then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$ language plpgsql;
