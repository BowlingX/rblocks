-- Definer: the editor changing the asset may not see the reference rows.
create or replace function app_private.tg__asset_published_notify()
returns trigger as $$
begin
  if exists (
    select 1 from app_public.content_ref r
    where r.asset_id = new.id and r.in_published
  ) then
    perform app_private.announce_cache_change('asset:published', 'update', new.id);
  end if;
  return new;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.tg__asset_published_notify() is 'Announces an asset change on `asset:published` only while published content places the asset, so subscribers without `asset_read` never learn the ids of unpublished assets. Records it for `cache_changes_since`.';
