create or replace function app_private.delete_user_asset_object() returns trigger
security definer language plpgsql as $$
begin
  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', json_build_array(old.storage_key)),
    job_key := 'delete-user-asset-object:' || old.id,
    job_key_mode := 'replace',
    max_attempts := 10
  );
  return old;
end;
$$;

comment on function app_private.delete_user_asset_object() is 'Queues removal of the stored object once its user asset row is gone.';


create or replace function app_private.profile_owner_id() returns text as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null or app_public.current_client_id() is not null then
    raise exception 'Only a person''s own session can change their profile picture'
      using errcode = 'insufficient_privilege';
  end if;
  return v_user_id;
end;
$$ language plpgsql stable;

comment on function app_private.profile_owner_id() is 'The signed-in person changing their own profile; raises for anonymous callers and OAuth tokens, delegated or not.';


create or replace function app_private.begin_user_asset_upload(
  p_kind app_public.user_asset_kind,
  p_content_type text,
  p_extension text,
  p_size_bytes bigint,
  p_ttl_seconds int
) returns app_public.user_asset as $$
declare
  v_user_id text := app_private.profile_owner_id();
  result app_public.user_asset;
begin
  delete from app_public.user_asset
  where user_id = v_user_id and kind = p_kind and state = 'pending';

  insert into app_public.user_asset (user_id, kind, storage_key, content_type, size_bytes, expires_at)
  values (
    v_user_id,
    p_kind,
    'user-assets/' || gen_random_uuid() || '.' || p_extension,
    p_content_type,
    p_size_bytes,
    now() + make_interval(secs => p_ttl_seconds)
  )
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_private.begin_user_asset_upload(app_public.user_asset_kind, text, text, bigint, int) is 'Registers a pending user asset for the signed-in person under a random storage key, replacing an earlier unfinished upload of the same kind. Called by the upload mutation before presigning.';

grant execute on function app_private.begin_user_asset_upload(app_public.user_asset_kind, text, text, bigint, int) to ":DB_ROLE_USER";


create or replace function app_private.finish_user_asset_upload(
  p_id uuid,
  p_size_bytes bigint
) returns void as $$
declare
  v_user_id text := app_private.profile_owner_id();
  v_kind app_public.user_asset_kind;
begin
  -- Parallel finishes of one user run one after the other, so each sees the other's ready row.
  perform 1 from app_auth."user" where id = v_user_id for no key update;
  select kind into v_kind
  from app_public.user_asset
  where id = p_id and user_id = v_user_id and state = 'pending'
  for update;

  if not found then
    raise exception 'User asset % is not a pending upload of the current user', p_id
      using errcode = 'BL002';
  end if;

  delete from app_public.user_asset
  where user_id = v_user_id and kind = v_kind and state = 'ready';

  update app_public.user_asset
  set state = 'ready', size_bytes = p_size_bytes, expires_at = null
  where id = p_id;

  if v_kind = 'avatar' then
    update app_auth."user" set image = p_id::text, "updatedAt" = now() where id = v_user_id;
  end if;
end;
$$ language plpgsql volatile security definer;

comment on function app_private.finish_user_asset_upload(uuid, bigint) is 'Makes a verified upload the current asset of its kind, replacing the previous one, and stores its id as the profile picture.';

grant execute on function app_private.finish_user_asset_upload(uuid, bigint) to ":DB_ROLE_USER";


create or replace function app_public.remove_avatar() returns boolean as $$
declare
  v_user_id text := app_private.profile_owner_id();
begin
  delete from app_public.user_asset
  where user_id = v_user_id and kind = 'avatar' and state = 'ready';

  if not found then
    return false;
  end if;

  update app_auth."user" set image = null, "updatedAt" = now() where id = v_user_id;
  return true;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.remove_avatar() is 'Deletes the profile picture of the signed-in user. Returns false when there was none.';

grant execute on function app_public.remove_avatar() to ":DB_ROLE_USER";


create or replace function app_private.avatar_storage_key(p_id uuid) returns text as $$
  select storage_key from app_public.user_asset
  where id = p_id and kind = 'avatar' and state = 'ready';
$$ language sql stable security definer;

comment on function app_private.avatar_storage_key(uuid) is 'Storage key of a current profile picture, for the public avatar route. Null for unknown, pending or replaced ids.';

grant execute on function app_private.avatar_storage_key(uuid) to ":DB_ROLE_USER";
