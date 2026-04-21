create or replace function app_public.publish_document(
  p_document_id uuid
) returns app_public.document as $$
declare
  user_role text := app_public.current_user_role();
  user_id text := app_public.current_user_id();
  doc app_public.document;
  history_id uuid;
begin
  if user_role is null or user_role not in ('publisher', 'admin') then
    raise exception 'Permission denied: publisher or admin role required';
  end if;

  select * into strict doc from app_public.document where id = p_document_id;

  insert into app_public.document_publish_history (document_id, data, action, published_by, status)
  values (p_document_id, doc.data, 'publish', user_id, 'pending')
  on conflict (document_id, status) where status = 'pending'
  do update set data = excluded.data, created_at = now()
  returning id into history_id;

  update app_public.document
  set status = 'pending', published_by = user_id, updated_at = now()
  where id = p_document_id
  returning * into doc;

  return doc;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.publish_document(uuid) is 'Initiates publishing of a document. Requires publisher or admin role. Creates a pending publish job that will be processed asynchronously by the worker.';

grant execute on function app_public.publish_document(uuid) to ":DB_ROLE_USER";


create or replace function app_public.unpublish_document(
  p_document_id uuid
) returns app_public.document as $$
declare
  user_role text := app_public.current_user_role();
  user_id text := app_public.current_user_id();
  doc app_public.document;
begin
  if user_role is null or user_role not in ('publisher', 'admin') then
    raise exception 'Permission denied: publisher or admin role required';
  end if;

  update app_public.document
  set published_data = null, published_at = null, published_by = null,
      status = 'draft', scheduled_at = null, updated_at = now()
  where id = p_document_id
  returning * into strict doc;

  insert into app_public.document_publish_history (document_id, data, action, published_by, status)
  values (p_document_id, doc.data, 'unpublish', user_id, 'done');

  return doc;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.unpublish_document(uuid) is 'Unpublishes a document, removing it from the public site. Requires publisher or admin role.';

grant execute on function app_public.unpublish_document(uuid) to ":DB_ROLE_USER";


create or replace function app_public.schedule_document(
  p_document_id uuid,
  p_scheduled_at timestamptz
) returns app_public.document as $$
declare
  user_role text := app_public.current_user_role();
  user_id text := app_public.current_user_id();
  doc app_public.document;
begin
  if user_role is null or user_role not in ('publisher', 'admin') then
    raise exception 'Permission denied: publisher or admin role required';
  end if;

  update app_public.document
  set scheduled_at = p_scheduled_at, updated_at = now()
  where id = p_document_id
  returning * into strict doc;

  insert into app_public.document_publish_history (document_id, data, action, published_by, status)
  values (p_document_id, doc.data, 'schedule', user_id, 'done');

  return doc;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.schedule_document(uuid, timestamptz) is 'Schedules a document for future publishing. Requires publisher or admin role.';

grant execute on function app_public.schedule_document(uuid, timestamptz) to ":DB_ROLE_USER";


create or replace function app_private.schedule_publish_job() returns trigger
security definer language plpgsql as $$
begin
  perform graphile_worker.add_job(
    'publishDocument',
    json_build_object(
      'publishHistoryId', NEW.id,
      'documentId', NEW.document_id
    ),
    job_key := 'publish:' || NEW.document_id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'publish'
  );
  return NEW;
end;
$$;

create trigger schedule_publish_worker_job
  after insert or update on app_public.document_publish_history
  for each row
  when (NEW.status = 'pending')
  execute function app_private.schedule_publish_job();
