create or replace function app_private.asset_delivery(
  p_ids uuid[]
) returns table (
  id uuid,
  category app_public.asset_category,
  state app_public.asset_state,
  content_type text,
  storage_key text,
  etag text,
  width int,
  height int,
  thumbhash text,
  alt_text text,
  caption text,
  watermark boolean,
  watermark_position app_public.asset_anchor,
  custom_metadata jsonb
) as $$
begin
  return query
    select a.id, a.category, a.state, a.content_type, a.storage_key, a.etag,
           a.width, a.height, a.thumbhash, a.alt_text, a.caption,
           a.watermark, a.watermark_position, a.custom_metadata
    from app_public.asset a
    where a.id = any(p_ids)
      and a.deleted_at is null
      and (
        (select app_public.has_permission('asset_read') or app_public.has_permission('content_read'))
        or exists (
          select 1 from app_public.content_ref r
          where r.asset_id = a.id
            and r.in_published
            and (r.source_item_id is null or exists (
              select 1 from app_public.collection_item i
              join app_public.collection c on c.id = i.collection_id
              where i.id = r.source_item_id and c.public_read
            ))
        )
      );
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.asset_delivery(uuid[]) is 'Delivery lookup backing the signed static-render batch query: the storage key and ETag plus layout and mutable-metadata columns for every non-deleted asset among the given ids (unknown/deleted ids are simply absent). The caller builds the imgproxy-signed URLs server-side and gates them on `state = ''ready'' and category = ''image''`. With `asset_read` or `content_read` it finds every asset, otherwise only those that published content places, which leaves out items of collections that are not public. The storage key never leaves the server.';

grant execute on function app_private.asset_delivery(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_render_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  content_type text,
  watermark boolean,
  watermark_position app_public.asset_anchor
) as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
    select a.storage_key, a.content_type, a.watermark, a.watermark_position
    from app_public.asset a
    where a.id = p_asset_id
      and a.deleted_at is null
      and a.state = 'ready'
      and a.category = 'image';
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_render_info(uuid) is 'Auth-gated render lookup backing the image proxy endpoint: the storage key, content type and watermark columns of a non-deleted, ready image asset. Requires the `asset_read` permission (raises otherwise). Empty when the asset does not exist, is not ready, or is not an image. The storage key stays server-side; the endpoint streams the imgproxy result back to the client.';

grant execute on function app_private.get_asset_render_info(uuid) to ":DB_ROLE_USER";
