create or replace function app_public.asset_version_uploaded_by_user(v app_public.asset_version)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = v.uploaded_by;
end;

comment on function app_public.asset_version_uploaded_by_user(app_public.asset_version) is 'The user who uploaded this file. Null once the user is gone.';

grant execute on function app_public.asset_version_uploaded_by_user(app_public.asset_version) to ":DB_ROLE_USER";


create or replace function app_private.apply_asset_version(
  p_version app_public.asset_version,
  p_actor text
) returns app_public.asset
language sql volatile as $$
  update app_public.asset a
  set storage_key = p_version.storage_key,
      content_type = p_version.content_type,
      original_filename = p_version.original_filename,
      size_bytes = p_version.size_bytes,
      etag = p_version.etag,
      width = p_version.width,
      height = p_version.height,
      duration_seconds = p_version.duration_seconds,
      exif = p_version.exif,
      thumbhash = p_version.thumbhash,
      sha256 = p_version.sha256,
      -- A classification still running describes the file that just left.
      classification_status = case when a.classification_status = 'pending' then 'skipped' else a.classification_status end,
      updated_by = p_actor
  where a.id = p_version.asset_id
  returning a.*;
$$;

comment on function app_private.apply_asset_version(app_public.asset_version, text) is 'Makes a version the file its asset serves: copies the file columns onto the asset and leaves alt text, caption, tags and custom metadata alone. A classification that has not finished is skipped.';


create or replace function app_private.promote_asset_replacement(
  p_staging_id uuid,
  p_content_type text,
  p_width int,
  p_height int,
  p_duration_seconds double precision,
  p_exif jsonb,
  p_thumbhash text,
  p_sha256 text
) returns app_public.asset
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_target app_public.asset;
  v_staging app_public.asset;
  v_version app_public.asset_version;
begin
  -- Target before staging row: the order a purge of the target cascades in.
  select t.* into v_target
  from app_public.asset s
  join app_public.asset t on t.id = s.replaces_asset_id
  where s.id = p_staging_id
  for update of t;

  select * into v_staging
  from app_public.asset
  where id = p_staging_id and state = 'processing'
  for update;
  if not found then
    return null;
  end if;

  insert into app_public.asset_version
    (asset_id, version, storage_key, content_type, original_filename, size_bytes, etag,
     width, height, duration_seconds, exif, thumbhash, sha256, uploaded_by, uploaded_at)
  select v_target.id, 1, v_target.storage_key, v_target.content_type, v_target.original_filename,
         v_target.size_bytes, v_target.etag, v_target.width, v_target.height, v_target.duration_seconds,
         v_target.exif, v_target.thumbhash, v_target.sha256, v_target.created_by, v_target.created_at
  where not exists (select 1 from app_public.asset_version where asset_id = v_target.id);

  update app_public.asset_version
  set replaced_at = now()
  where asset_id = v_target.id and replaced_at is null;

  -- The version keeps the upload's id, so the id still leads to the asset once the upload row is gone.
  insert into app_public.asset_version
    (id, asset_id, version, storage_key, content_type, original_filename, size_bytes, etag,
     width, height, duration_seconds, exif, thumbhash, sha256, uploaded_by, uploaded_at)
  select p_staging_id, v_target.id, max(v.version) + 1, v_staging.storage_key,
         coalesce(p_content_type, v_staging.content_type), v_staging.original_filename,
         v_staging.size_bytes, v_staging.etag, p_width, p_height, p_duration_seconds,
         p_exif, p_thumbhash, p_sha256, v_staging.created_by, now()
  from app_public.asset_version v
  where v.asset_id = v_target.id
  returning * into v_version;

  delete from app_public.asset where id = p_staging_id;

  v_target := app_private.apply_asset_version(v_version, v_staging.created_by);
  perform app_private.audit_asset_event('ASSET_REPLACED', v_target, v_staging.created_by, v_staging.created_via);
  return v_target;
end;
$$;

comment on function app_private.promote_asset_replacement(uuid, text, int, int, double precision, jsonb, text, text) is 'Worker-only: makes a processed replacement upload the file of the asset it replaces. The first replacement also records the outgoing file as version 1. The upload row is deleted and the new version takes its id, so `assetVersion(rowId: <upload id>)` answers with the replaced asset. Audited as `ASSET_REPLACED` for the uploader. Returns the replaced asset, or null when the upload is no longer `processing`.';


create or replace function app_public.restore_asset_version(p_version_id uuid) returns app_public.asset
language plpgsql volatile strict security definer set search_path = pg_catalog, public as $$
declare
  v_version app_public.asset_version;
  v_asset app_public.asset;
  v_actor text := app_private.actor_user_id();
begin
  perform app_private.assert_permission('asset_write');

  select a.* into v_asset
  from app_public.asset a
  where a.id = (select v.asset_id from app_public.asset_version v where v.id = p_version_id)
  for update;
  select * into v_version from app_public.asset_version where id = p_version_id for update;
  if not found then
    raise exception 'Asset version % does not exist', p_version_id using errcode = 'no_data_found';
  end if;
  if v_version.replaced_at is null then
    return v_asset;
  end if;
  if (app_public.asset_replacement_upload(v_asset)).id is not null then
    raise exception 'Asset % has a replacement in flight', v_asset.id using errcode = 'BL028';
  end if;

  update app_public.asset_version
  set replaced_at = now()
  where asset_id = v_asset.id and replaced_at is null;

  update app_public.asset_version
  set replaced_at = null
  where id = p_version_id
  returning * into v_version;

  v_asset := app_private.apply_asset_version(v_version, v_actor);
  perform app_private.audit_asset_event('ASSET_VERSION_RESTORED', v_asset, v_actor, app_public.current_client_id());
  return v_asset;
end;
$$;

comment on function app_public.restore_asset_version(uuid) is 'Makes an earlier file of an asset the one it serves again; the file it replaces stays in the version list. No file is copied, so the version keeps its id and number. Alt text, caption, tags and custom metadata stay as they are. Does nothing for the current version; fails with `BL028` while a replacement is uploading. Requires `asset_write`.';

grant execute on function app_public.restore_asset_version(uuid) to ":DB_ROLE_USER";


create or replace function app_private.asset_storage_keys(p_asset_ids uuid[]) returns setof text
language sql stable as $$
  select a.storage_key from app_public.asset a where a.id = any(p_asset_ids)
  union
  select v.storage_key from app_public.asset_version v where v.asset_id = any(p_asset_ids)
  union
  select s.storage_key from app_public.asset s where s.replaces_asset_id = any(p_asset_ids)
$$;

comment on function app_private.asset_storage_keys(uuid[]) is 'Every storage object the given assets hold: their file, the files of their versions and those of their replacement uploads.';


create or replace function app_private.purge_asset_versions(p_days int) returns integer
language plpgsql volatile as $$
declare
  v_keys text[];
begin
  with removed as (
    delete from app_public.asset_version v
    where v.replaced_at < now() - make_interval(days => p_days)
    returning v.storage_key
  )
  select array_agg(storage_key) into v_keys from removed;

  perform app_private.enqueue_object_deletion(v_keys);
  return coalesce(cardinality(v_keys), 0);
end;
$$;

comment on function app_private.purge_asset_versions(int) is 'Worker-only: deletes the versions replaced more than the given number of days ago and queues the removal of their storage objects. The current version of an asset always stays. Returns the number of versions removed.';


create or replace function app_private.get_asset_version_download_info(
  p_asset_id uuid,
  p_version_id uuid
) returns table (
  storage_key text,
  content_type text,
  original_filename text,
  size_bytes bigint,
  etag text
) as $$
begin
  perform app_private.assert_permission('asset_read');

  return query
    select v.storage_key, v.content_type, v.original_filename, v.size_bytes, v.etag
    from app_public.asset_version v
    where v.id = p_version_id and v.asset_id = p_asset_id;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_version_download_info(uuid, uuid) is 'Delivery lookup backing the version download endpoint: storage key and headers of one version of an asset. Requires the `asset_read` permission (raises otherwise). Empty when the asset has no such version.';

grant execute on function app_private.get_asset_version_download_info(uuid, uuid) to ":DB_ROLE_USER";
