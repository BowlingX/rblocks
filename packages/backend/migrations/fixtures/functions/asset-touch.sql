create or replace function app_private.tg__asset_touch() returns trigger as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(app_public.current_user_id(), new.updated_by);
  return new;
end;
$$ language plpgsql;
