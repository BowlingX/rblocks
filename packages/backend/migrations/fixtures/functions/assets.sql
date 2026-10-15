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
  v_user_id text := current_setting('jwt.claims.user_id', true);
  v_id uuid := uuidv7();
  v_storage_key text;
  v_pending_count int;
  result app_public.asset;
begin
  perform app_private.assert_permission('asset_write');

  -- Parallel begins of one user would each count only committed uploads.
  perform pg_advisory_xact_lock(hashtext('app_public.begin_asset_upload'), hashtext(v_user_id));
  select count(*) into v_pending_count
  from app_public.asset
  where created_by = v_user_id and state = 'pending';

  if v_pending_count >= p_max_pending then
    raise exception 'Too many uploads in progress (limit %)', p_max_pending
      using errcode = 'BL003';
  end if;

  v_storage_key := to_char(now() at time zone 'utc', 'YYYY/MM/') || v_id || '.' || p_extension;

  insert into app_public.asset (id, storage_key, content_type, category, original_filename, created_by, updated_by)
  values (v_id, v_storage_key, p_content_type, p_category, p_filename, v_user_id, v_user_id);

  insert into app_private.asset_upload (asset_id, declared_size_bytes, declared_content_type, expires_at)
  values (v_id, p_size_bytes, p_content_type, now() + make_interval(secs => p_ttl_seconds));

  perform app_private.add_tree_node_impl(
    'app_public.asset_tree', p_parent_id, p_slug, v_id, p_order_index, 'asset',
    coalesce(p_name, p_filename),
    p_ref_column => 'asset_id', p_permission => 'asset_write'
  );

  select * into strict result from app_public.asset where id = v_id;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) is 'Registers a pending asset with a server-minted storage key, its upload bookkeeping row and its tree node. Called by the upload mutations before presigning.';

grant execute on function app_private.begin_asset_upload(uuid, text, text, text, text, app_public.asset_category, text, bigint, text, int, int) to ":DB_ROLE_USER";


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
  where id = p_asset_id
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
$$ language plpgsql volatile security definer;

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
$$ language plpgsql stable security definer;

comment on function app_private.assert_asset_linkable(uuid) is 'Raises unless the asset exists and is `ready`. Guards tree linking so expired or failed uploads cannot be re-attached as nodes without bytes.';

grant execute on function app_private.assert_asset_linkable(uuid) to ":DB_ROLE_USER";


create or replace function app_private.get_asset_upload_info(
  p_asset_id uuid
) returns table (
  storage_key text,
  state app_public.asset_state,
  content_type text,
  multipart_upload_id text,
  declared_size_bytes bigint
) as $$
begin
  perform app_private.assert_permission('asset_write');

  return query
    select a.storage_key, a.state, a.content_type, u.multipart_upload_id, u.declared_size_bytes
    from app_public.asset a
    left join app_private.asset_upload u on u.asset_id = a.id
    where a.id = p_asset_id;
end;
$$ language plpgsql stable security definer;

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
$$ language plpgsql stable security definer;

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
$$ language plpgsql volatile security definer;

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
$$ language plpgsql volatile security definer;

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

  if p_delete_object then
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
$$ language plpgsql volatile security definer;

comment on function app_private.fail_asset_upload_internal(uuid, app_public.asset_error_reason, boolean) is 'Marks an in-flight asset as failed with a machine-readable reason, optionally enqueueing deletion of the stored object (rejected bytes). Worker/owner variant without a permission check.';


create or replace function app_private.fail_asset_upload(
  p_asset_id uuid,
  p_reason app_public.asset_error_reason,
  p_delete_object boolean default false
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.fail_asset_upload_internal(p_asset_id, p_reason, p_delete_object);
end;
$$ language plpgsql volatile security definer;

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
$$ language plpgsql volatile security definer;

comment on function app_private.expire_asset_upload_internal(uuid) is 'Expires a pending upload: removes its bookkeeping row and tree node (which soft-deletes the asset) and enqueues deletion of any bytes that reached storage. Returns null when the asset already left `pending` — safe under races with finalization.';


create or replace function app_private.expire_asset_upload(
  p_asset_id uuid
) returns app_public.asset as $$
begin
  perform app_private.assert_permission('asset_write');
  return app_private.expire_asset_upload_internal(p_asset_id);
end;
$$ language plpgsql volatile security definer;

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
$$ language plpgsql volatile security definer;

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
$$ language plpgsql volatile security definer;

comment on function app_private.finish_asset_processing(uuid, text, int, int, double precision, jsonb, text, text, boolean) is 'Worker-only: stores extracted metadata and moves the asset to `ready`. The detected content type replaces the declared one. When p_classify is true the classification job is enqueued atomically with the transition; otherwise classification is marked skipped. Returns null when the asset is no longer `processing`.';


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
  where id = p_asset_id
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_private.set_asset_classification(uuid, text, text[], text, text, app_public.asset_classification_status) is 'Worker-only: records classification results. Never overwrites user-provided alt text or tags. Returns null when the asset no longer exists.';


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
$$ language plpgsql volatile security definer;

comment on function app_private.retry_asset_processing(uuid) is 'Re-enqueues metadata processing for a failed asset whose bytes are still in storage (`processing_error`). Raises for validation failures whose bytes were deleted and for assets that never completed their upload.';

grant execute on function app_private.retry_asset_processing(uuid) to ":DB_ROLE_USER";
