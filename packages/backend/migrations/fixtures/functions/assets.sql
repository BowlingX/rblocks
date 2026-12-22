create or replace function app_private.register_pending_asset(
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int,
  p_max_pending int,
  p_replaces_asset_id uuid default null
) returns uuid as $$
declare
  v_user_id text := current_setting('jwt.claims.user_id', true);
  v_id uuid := uuidv7();
  v_pending_count int;
begin
  -- Parallel begins of one user would each count only committed uploads.
  perform pg_advisory_xact_lock(hashtext('app_public.begin_asset_upload'), hashtext(v_user_id));
  select count(*) into v_pending_count
  from app_public.asset
  where created_by = v_user_id and state = 'pending';

  if v_pending_count >= p_max_pending then
    raise exception 'Too many uploads in progress (limit %)', p_max_pending
      using errcode = 'BL003';
  end if;

  insert into app_public.asset
    (id, storage_key, content_type, category, original_filename, created_by, updated_by, replaces_asset_id, deleted_at)
  values
    (v_id, to_char(now() at time zone 'utc', 'YYYY/MM/') || v_id || '.' || p_extension,
     p_content_type, p_category, p_filename, v_user_id, v_user_id, p_replaces_asset_id,
     -- No tree node ever holds a replacement upload.
     case when p_replaces_asset_id is not null then now() end);

  insert into app_private.asset_upload (asset_id, declared_size_bytes, declared_content_type, expires_at)
  values (v_id, p_size_bytes, p_content_type, now() + make_interval(secs => p_ttl_seconds));

  return v_id;
end;
$$ language plpgsql volatile;

comment on function app_private.register_pending_asset(text, text, app_public.asset_category, text, bigint, int, int, uuid) is 'Inserts a pending asset with a server-minted storage key and its upload bookkeeping row, within the uploader''s limit of pending uploads. The upload of a replacement file starts out soft-deleted, so nothing lists or delivers it. Returns the new asset id.';


create or replace function app_private.begin_asset_upload(
  p_parent_id uuid,
  p_slug text,
  p_name text,
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_order_index text,
  p_ttl_seconds int,
  p_max_pending int
) returns app_public.asset as $$
declare
  v_id uuid;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  v_id := app_private.register_pending_asset(
    p_filename, p_content_type, p_category, p_extension, p_size_bytes, p_ttl_seconds, p_max_pending
  );

  perform app_private.add_tree_node_impl(
    'app_public.asset_tree', p_parent_id, p_slug, v_id, p_order_index, 'asset',
    coalesce(p_name, p_filename),
    p_ref_column => 'asset_id', p_permission => 'asset_write'
  );

  select * into strict result from app_public.asset where id = v_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) is 'Registers a pending asset with a server-minted storage key, its upload bookkeeping row and its tree node. Called by the upload mutations before presigning.';

grant execute on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) to ":DB_ROLE_USER";


create or replace function app_public.asset_replacement_upload(a app_public.asset) returns app_public.asset
language sql stable as $$
  select s.* from app_public.asset s
  where s.replaces_asset_id = a.id and s.state in ('pending', 'uploaded', 'processing')
$$;

comment on function app_public.asset_replacement_upload(app_public.asset) is 'The upload of a replacement file that is on its way for this asset, uploading or being processed; `abortAssetUpload` cancels it while it is uploading. Null when none is on its way, also once it went through or failed.';

grant execute on function app_public.asset_replacement_upload(app_public.asset) to ":DB_ROLE_USER";


create or replace function app_private.begin_asset_replacement(
  p_asset_id uuid,
  p_filename text,
  p_content_type text,
  p_category app_public.asset_category,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int,
  p_max_pending int
) returns app_public.asset as $$
declare
  v_target app_public.asset;
  v_id uuid;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  select * into v_target from app_public.asset where id = p_asset_id for no key update;
  if not found or v_target.state <> 'ready' or v_target.deleted_at is not null then
    raise exception 'Asset % cannot be replaced', p_asset_id
      using errcode = 'BL002';
  end if;
  if v_target.category <> p_category then
    raise exception 'Asset % holds a % file; a % file cannot replace it', p_asset_id, v_target.category, p_category
      using errcode = 'BL027';
  end if;
  if (app_public.asset_replacement_upload(v_target)).id is not null then
    raise exception 'Asset % has a replacement in flight', p_asset_id
      using errcode = 'BL028';
  end if;

  v_id := app_private.register_pending_asset(
    p_filename, p_content_type, p_category, p_extension, p_size_bytes, p_ttl_seconds, p_max_pending, p_asset_id
  );

  select * into strict result from app_public.asset where id = v_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.begin_asset_replacement(uuid, text, text, app_public.asset_category, text, bigint, int, int) is 'Registers the pending upload of a replacement file for a `ready` asset that is not in the trash: an asset row of its own with `replaces_asset_id` set and no tree node, so the upload, finalize and processing steps treat it like any upload. The file must be of the asset''s category (`BL027`) and only one replacement per asset may be in flight (`BL028`). Called by the replacement upload mutations before presigning.';

grant execute on function app_private.begin_asset_replacement(uuid, text, text, app_public.asset_category, text, bigint, int, int) to ":DB_ROLE_USER";


create or replace function app_public.update_asset_metadata(
  p_asset_id uuid,
  p_alt_text text,
  p_tags text[],
  p_custom_metadata jsonb,
  p_caption text default null,
  p_watermark boolean default false,
  p_watermark_position app_public.asset_anchor default null,
  p_revision integer default null
) returns app_public.asset as $$
declare
  v_revision integer;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  select revision into v_revision
  from app_public.asset
  where id = p_asset_id and replaces_asset_id is null
  for update;

  if not found then
    raise exception 'Asset % does not exist', p_asset_id
      using errcode = 'BL002';
  end if;
  if p_revision is not null and v_revision <> p_revision then
    raise exception 'Asset % changed since revision %', p_asset_id, p_revision
      using errcode = 'BL021', detail = v_revision::text;
  end if;

  update app_public.asset
  set alt_text = p_alt_text,
      caption = p_caption,
      watermark = coalesce(p_watermark, false),
      watermark_position = p_watermark_position,
      tags = coalesce(p_tags, '{}'),
      custom_metadata = coalesce(p_custom_metadata, '{}'::jsonb)
  where id = p_asset_id
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.update_asset_metadata(uuid, text, text[], jsonb, text, boolean, app_public.asset_anchor, integer) is 'Replaces the user-editable metadata of an asset: alt text and caption (null clears them), tags, custom fields, whether it carries the watermark (null means no) and the watermark position (null uses the default position). Fails with `BL021` (current revision in the detail) when the asset moved past `pRevision`; a null revision skips that check.';

grant execute on function app_public.update_asset_metadata(uuid, text, text[], jsonb, text, boolean, app_public.asset_anchor, integer) to ":DB_ROLE_USER";


create or replace function app_private.assert_asset_linkable(
  p_asset_id uuid
) returns void as $$
begin
  if not exists (
    select 1 from app_public.asset where id = p_asset_id and state = 'ready'
  ) then
    raise exception 'Asset % is not available for linking', p_asset_id
      using errcode = 'BL002';
  end if;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.assert_asset_linkable(uuid) is 'Raises unless the asset exists and is `ready`. Guards tree linking so expired or failed uploads cannot be re-attached as nodes without bytes.';

grant execute on function app_private.assert_asset_linkable(uuid) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_upload_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  state app_public.asset_state,
  multipart_upload_id text,
  declared_size_bytes bigint
) as $$
begin
  perform app_private.assert_permission('asset_write');

  return query
    select a.storage_key, a.state, u.multipart_upload_id, u.declared_size_bytes
    from app_public.asset a
    left join app_private.asset_upload u on u.asset_id = a.id
    where a.id = p_asset_id;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_upload_info(uuid) is 'Internal lookup joining the asset with its in-flight upload bookkeeping. Empty when the asset does not exist.';

grant execute on function app_private.get_asset_upload_info(uuid) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_download_info(
  p_asset_id uuid,
  p_require_read boolean default false
) returns table (
  storage_key text,
  content_type text,
  original_filename text,
  size_bytes bigint,
  etag text,
  watermark boolean,
  watermark_position app_public.asset_anchor,
  category app_public.asset_category,
  state app_public.asset_state
) as $$
begin
  if p_require_read then
    perform app_private.assert_permission('asset_read');
  end if;

  return query
    select a.storage_key, a.content_type, a.original_filename, a.size_bytes, a.etag,
           a.watermark, a.watermark_position, a.category, a.state
    from app_public.asset a
    where a.id = p_asset_id
      and a.deleted_at is null
      and a.state in ('uploaded', 'processing', 'ready');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.get_asset_download_info(uuid, boolean) is 'Delivery lookup backing the download endpoint: storage key, headers (content type, filename, size, etag) and the columns that decide on a watermarked rendition (watermark, its position, category, state) for a non-deleted, downloadable asset. Empty when the asset does not exist or is not downloadable. The endpoint is public and serves a watermarked rendition of watermarked images; `p_require_read` backs its unmarked-original variant and requires the `asset_read` permission (raises otherwise).';

grant execute on function app_private.get_asset_download_info(uuid, boolean) to ":DB_ROLE_USER";


create or replace function app_private.set_asset_multipart_id(
  p_asset_id uuid,
  p_upload_id text
) returns void as $$
declare
  v_updated int;
begin
  perform app_private.assert_permission('asset_write');

  update app_private.asset_upload
  set multipart_upload_id = p_upload_id
  where asset_id = p_asset_id
    and multipart_upload_id is null
    and exists (select 1 from app_public.asset where id = p_asset_id and state = 'pending');

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'Asset % is not awaiting a multipart upload', p_asset_id
      using errcode = 'BL002';
  end if;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.set_asset_multipart_id(uuid, text) is 'Records the storage multipart upload id for a pending asset. One-shot: raises when the asset is not pending or already has a multipart upload.';

grant execute on function app_private.set_asset_multipart_id(uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.mark_asset_uploaded(
  p_asset_id uuid,
  p_size_bytes bigint,
  p_etag text
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  update app_public.asset
  set state = 'uploaded', size_bytes = p_size_bytes, etag = p_etag
  where id = p_asset_id and state = 'pending'
  returning * into result;

  if not found then
    select * into result from app_public.asset where id = p_asset_id;
    if not found or result.state in ('failed', 'expired') then
      raise exception 'Asset % is not awaiting finalization', p_asset_id
        using errcode = 'BL002';
    end if;
    return result;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;

  perform graphile_worker.add_job(
    'processAsset',
    json_build_object('assetId', p_asset_id),
    job_key := 'process-asset:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'assets'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.mark_asset_uploaded(uuid, bigint, text) is 'Moves a verified upload from `pending` to `uploaded` and enqueues metadata processing. Idempotent: repeated calls return the current row once the upload left `pending`; raises for failed or expired uploads.';

grant execute on function app_private.mark_asset_uploaded(uuid, bigint, text) to ":DB_ROLE_USER";


create or replace function app_private.fail_asset_upload_internal(
  p_asset_id uuid,
  p_reason app_public.asset_error_reason,
  p_delete_object boolean default false
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set state = 'failed', error_reason = p_reason
  where id = p_asset_id and state in ('pending', 'uploaded', 'processing')
  returning * into result;

  if not found then
    select * into result from app_public.asset where id = p_asset_id;
    if not found or result.state <> 'failed' then
      raise exception 'Asset % cannot be marked failed', p_asset_id
        using errcode = 'BL002';
    end if;
    return result;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;

  if p_delete_object or result.replaces_asset_id is not null then
    perform graphile_worker.add_job(
      'deleteAssetObjects',
      json_build_object('keys', json_build_array(result.storage_key)),
      job_key := 'delete-asset-object:' || p_asset_id,
      job_key_mode := 'replace',
      max_attempts := 10
    );
  end if;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.fail_asset_upload_internal(uuid, app_public.asset_error_reason, boolean) is 'Marks an in-flight asset as failed with a machine-readable reason, optionally enqueueing deletion of the stored object (rejected bytes). The object of a replacement upload always goes, as such an upload cannot be retried. Worker/owner variant without a permission check.';


create or replace function app_private.fail_asset_upload(
  p_asset_id uuid,
  p_reason app_public.asset_error_reason,
  p_delete_object boolean default false
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.fail_asset_upload_internal(p_asset_id, p_reason, p_delete_object);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.fail_asset_upload(uuid, app_public.asset_error_reason, boolean) is 'Marks an in-flight asset as failed with a machine-readable reason. Requires asset_write.';

grant execute on function app_private.fail_asset_upload(uuid, app_public.asset_error_reason, boolean) to ":DB_ROLE_USER";


create or replace function app_private.expire_asset_upload_internal(
  p_asset_id uuid
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set state = 'expired'
  where id = p_asset_id and state = 'pending'
  returning * into result;

  if not found then
    return null;
  end if;

  delete from app_private.asset_upload where asset_id = p_asset_id;
  delete from app_public.asset_tree where asset_id = p_asset_id;

  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', json_build_array(result.storage_key)),
    job_key := 'delete-asset-object:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 10
  );

  select * into result from app_public.asset where id = p_asset_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.expire_asset_upload_internal(uuid) is 'Expires a pending upload: removes its bookkeeping row and tree node (which soft-deletes the asset) and enqueues deletion of any bytes that reached storage. Returns null when the asset already left `pending`, which makes it safe under races with finalization.';


create or replace function app_private.expire_asset_upload(
  p_asset_id uuid
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.expire_asset_upload_internal(p_asset_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.expire_asset_upload(uuid) is 'Expires a pending upload on behalf of the current user (abort/cancel). Requires asset_write.';

grant execute on function app_private.expire_asset_upload(uuid) to ":DB_ROLE_USER";


create or replace function app_private.start_asset_processing(
  p_asset_id uuid
) returns boolean as $$
declare
  v_updated int;
begin
  update app_public.asset
  set state = 'processing'
  where id = p_asset_id and state in ('uploaded', 'processing');

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.start_asset_processing(uuid) is 'Worker-only: claims an uploaded asset for metadata processing. Returns false when the asset is not in a processable state (job raced a deletion or failure).';


create or replace function app_private.finish_asset_processing(
  p_asset_id uuid,
  p_content_type text,
  p_width int,
  p_height int,
  p_duration_seconds double precision,
  p_exif jsonb,
  p_thumbhash text,
  p_sha256 text,
  p_classify boolean
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  if exists (select 1 from app_public.asset where id = p_asset_id and replaces_asset_id is not null) then
    return app_private.promote_asset_replacement(
      p_asset_id, p_content_type, p_width, p_height, p_duration_seconds, p_exif, p_thumbhash, p_sha256
    );
  end if;

  update app_public.asset
  set state = 'ready',
      content_type = coalesce(p_content_type, content_type),
      width = p_width,
      height = p_height,
      duration_seconds = p_duration_seconds,
      exif = p_exif,
      thumbhash = p_thumbhash,
      sha256 = p_sha256,
      classification_status = case when p_classify then 'pending' else 'skipped' end::app_public.asset_classification_status
  where id = p_asset_id and state = 'processing'
  returning * into result;

  if found and p_classify then
    perform graphile_worker.add_job(
      'classifyAsset',
      json_build_object('assetId', p_asset_id),
      job_key := 'classify-asset:' || p_asset_id,
      job_key_mode := 'replace',
      max_attempts := 3,
      -- Its own serial queue, after publishes: paid calls never hold both worker slots.
      queue_name := 'classify',
      priority := 10
    );
  end if;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.finish_asset_processing(uuid, text, int, int, double precision, jsonb, text, text, boolean) is 'Worker-only: stores extracted metadata and moves the asset to `ready`. The detected content type replaces the declared one. When p_classify is true the classification job is enqueued atomically with the transition; otherwise classification is marked skipped. A replacement upload never becomes `ready`: its file is promoted onto the asset it replaces, which is returned. Returns null when the asset is no longer `processing`.';


create or replace function app_private.set_asset_classification(
  p_asset_id uuid,
  p_alt_text text,
  p_tags text[],
  p_provider text,
  p_model text,
  p_status app_public.asset_classification_status
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  update app_public.asset
  set alt_text = coalesce(alt_text, p_alt_text),
      tags = case when cardinality(tags) = 0 then coalesce(p_tags, tags) else tags end,
      classification_provider = coalesce(p_provider, classification_provider),
      classification_model = coalesce(p_model, classification_model),
      classification_status = p_status,
      classified_at = case when p_status = 'completed' then now() else classified_at end
  where id = p_asset_id and classification_status = 'pending'
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.set_asset_classification(uuid, text, text[], text, text, app_public.asset_classification_status) is 'Worker-only: records classification results. Never overwrites user-provided alt text or tags. Returns null when the asset no longer exists or no longer awaits classification, as after its file was replaced.';


create or replace function app_private.retry_asset_processing(
  p_asset_id uuid
) returns app_public.asset as $$
declare
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  update app_public.asset
  set state = 'uploaded', error_reason = null
  where id = p_asset_id
    and state = 'failed'
    and error_reason = 'processing_error'
    and size_bytes is not null
    and replaces_asset_id is null
  returning * into result;

  if not found then
    raise exception 'Asset % cannot be reprocessed', p_asset_id
      using errcode = 'BL002';
  end if;

  perform graphile_worker.add_job(
    'processAsset',
    json_build_object('assetId', p_asset_id),
    job_key := 'process-asset:' || p_asset_id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'assets'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.retry_asset_processing(uuid) is 'Re-enqueues metadata processing for a failed asset whose bytes are still in storage (`processing_error`). Raises for validation failures whose bytes were deleted, for assets that never completed their upload and for replacement uploads, which are started again instead.';

grant execute on function app_private.retry_asset_processing(uuid) to ":DB_ROLE_USER";
