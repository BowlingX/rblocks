create or replace function app_private.asset_delivery(
  p_ids uuid[]
) returns table (
  id uuid,
  category app_public.asset_category,
  state app_public.asset_state,
  content_type text,
  storage_key text,
  width int,
  height int,
  thumbhash text,
  alt_text text,
  custom_metadata jsonb
) as $$
  select a.id, a.category, a.state, a.content_type, a.storage_key,
         a.width, a.height, a.thumbhash, a.alt_text, a.custom_metadata
  from app_public.asset a
  where a.id = any(p_ids)
    and a.deleted_at is null;
$$ language sql stable security definer;

comment on function app_private.asset_delivery(uuid[]) is 'Delivery lookup backing the signed static-render batch query: the storage key plus layout and mutable-metadata columns for every non-deleted asset among the given ids (unknown/deleted ids are simply absent). The caller builds the imgproxy-signed URLs server-side and gates them on `state = ''ready'' and category = ''image''`. No permission check — signed delivery URLs are public and the storage key never leaves the server.';

grant execute on function app_private.asset_delivery(uuid[]) to ":DB_ROLE_USER";


drop function if exists app_private.asset_previews(uuid[]);

create or replace function app_private.asset_previews(
  p_ids uuid[]
) returns table (
  id uuid,
  name text,
  category app_public.asset_category,
  state app_public.asset_state,
  content_type text,
  width int,
  height int,
  thumbhash text,
  alt_text text,
  custom_metadata jsonb
) as $$
  select a.id,
         (select coalesce(nullif(t.name, ''), t.slug)
          from app_public.asset_tree t
          where t.asset_id = a.id
          order by t.sort_path
          limit 1) as name,
         a.category, a.state, a.content_type, a.width, a.height, a.thumbhash, a.alt_text, a.custom_metadata
  from app_public.asset a
  where a.id = any(p_ids)
    and a.deleted_at is null;
$$ language sql stable security definer;

comment on function app_private.asset_previews(uuid[]) is 'Lightweight preview lookup for the asset picker and editor enrichment: the tree node display name (falling back to its slug) plus layout hints and mutable metadata for every non-deleted asset among the given ids (unknown/deleted ids are absent). No permission check — granted to authenticated sessions only.';

grant execute on function app_private.asset_previews(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_render_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  content_type text
) as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
    select a.storage_key, a.content_type
    from app_public.asset a
    where a.id = p_asset_id
      and a.deleted_at is null
      and a.state = 'ready'
      and a.category = 'image';
end;
$$ language plpgsql stable security definer;

comment on function app_private.get_asset_render_info(uuid) is 'Auth-gated render lookup backing the image proxy endpoint: the storage key and content type of a non-deleted, ready image asset. Requires the `asset_read` permission (raises otherwise). Empty when the asset does not exist, is not ready, or is not an image. The storage key stays server-side; the endpoint streams the imgproxy result back to the client.';

grant execute on function app_private.get_asset_render_info(uuid) to ":DB_ROLE_USER";
