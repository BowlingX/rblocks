create or replace function app_private.draft_publish_for_update(p_created_by text) returns uuid as $$
declare
  v_publish_id uuid;
begin
  -- Without a draft there is no row to lock, so parallel first edits race on the insert; the
  -- loop also covers a draft created by another session and submitted before it could be locked.
  loop
    select id into v_publish_id from app_public.publish where status = 'draft' for update;
    exit when found;
    insert into app_public.publish (status, created_by) values ('draft', p_created_by)
    on conflict ((true)) where status = 'draft' do nothing
    returning id into v_publish_id;
    exit when v_publish_id is not null;
  end loop;
  return v_publish_id;
end;
$$ language plpgsql volatile;

comment on function app_private.draft_publish_for_update(text) is 'The global draft publish, locked for the rest of the transaction; created with `p_created_by` as its author when none exists. Parallel callers all get the same draft.';

create or replace function app_private.get_or_create_current_publish() returns uuid as $$
declare
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null then return null; end if;
  return app_private.draft_publish_for_update(v_user_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.get_or_create_current_publish() to ":DB_ROLE_USER";


-- Supersession rules A-C (delete subsumes, add subsumes later mutations, a tree
-- delete skips the matching publish_content) are specified in docs/architecture.
-- They run here at trigger time and again in cleanup_publish_ops at submit.
-- Resolves which tree (`document` or `symbol`) a document belongs to by
-- looking it up in the two tree tables. Returns null if neither tree has a
-- row for the document; used by publish-op callers to decide which tree
-- to tag a publish_content / unpublish op with.
create or replace function app_private.tree_kind_for_document(
  p_document_id uuid
) returns app_public.publish_tree_kind
language sql stable as $$
  select case
    when exists (
      select 1 from app_public.document_tree where document_id = p_document_id
    ) then 'document'::app_public.publish_tree_kind
    when exists (
      select 1 from app_public.symbol_tree where document_id = p_document_id
    ) then 'symbol'::app_public.publish_tree_kind
    else null
  end;
$$;


create or replace function app_private.add_publish_contributor(p_publish_id uuid) returns void
language sql volatile as $$
  update app_public.publish
  set contributors = array_append(contributors, app_public.current_user_id()),
      updated_at = now()
  where id = p_publish_id
    and not (contributors @> array[app_public.current_user_id()])
$$;

comment on function app_private.add_publish_contributor(uuid) is 'Records the session user as a contributor of a publish.';


create or replace function app_private.append_to_current_publish(
  p_tree app_public.publish_tree_kind,
  p_operation app_public.publish_op_kind,
  p_target_id uuid,
  p_payload jsonb default '{}',
  p_expected_prior_state jsonb default null
) returns uuid as $$
declare
  v_publish_id uuid;
  v_has_prior_add boolean;
  v_doc_id uuid;
  v_status app_public.publish_op_status := 'pending';
  v_error_reason text;
begin
  v_publish_id := app_private.get_or_create_current_publish();
  if v_publish_id is null then return null; end if;

  if p_operation = 'delete' then
    select exists(
      select 1 from app_public.publish_operation po
      where po.publish_id = v_publish_id and po.tree = p_tree
        and po.target_id = p_target_id and po.operation = 'add'
        and po.status = 'pending'
    ) into v_has_prior_add;

    -- Rule A: skip every prior non-delete op on the same target.
    update app_public.publish_operation
    set status = 'skipped',
        error_reason = 'superseded by delete',
        updated_at = now()
    where publish_id = v_publish_id and tree = p_tree
      and target_id = p_target_id
      and operation <> 'delete'
      and status = 'pending';

    -- Rule C: a leaf tree delete (document or symbol) also skips the
    -- publish_content op on every variant of the wrapped document (different
    -- target_id, so Rule A misses them; target_id is variant.id, reachable
    -- via document_variant.document_id). Folder deletes carry no document_id,
    -- so the guard naturally excludes them.
    v_doc_id := nullif(p_expected_prior_state->>'document_id', '')::uuid;
    if v_doc_id is not null then
      update app_public.publish_operation po
      set status = 'skipped',
          error_reason = 'superseded by tree delete of wrapping node',
          updated_at = now()
      from app_public.document_variant v
      where po.publish_id = v_publish_id
        and po.operation = 'publish_content'
        and po.target_id = v.id
        and v.document_id = v_doc_id
        and po.status = 'pending';
    end if;

    -- A node can be live while its add is pending (a folder published along
    -- with its child, a restored node); its delete still has to unpublish it.
    if v_has_prior_add and not exists (
      select from app_public.published_tree where p_tree = 'document' and id = p_target_id
      union all
      select from app_public.published_symbol_tree where p_tree = 'symbol' and id = p_target_id
    ) then
      -- add+delete cancels; the deleted state, deleter and time live on the
      -- skipped add's payload for restore and the audit timeline.
      update app_public.publish_operation
      set payload = payload || coalesce(p_expected_prior_state, '{}'::jsonb)
            || jsonb_build_object('deleted_by', app_public.current_user_id(),
                 'deleted_via', app_public.current_client_id(), 'deleted_at', now()),
          updated_at = now()
      where publish_id = v_publish_id and tree = p_tree
        and target_id = p_target_id and operation = 'add';
      return v_publish_id;
    end if;
  end if;

  -- Rule D: publish_content and unpublish are mutually exclusive on the
  -- same variant. Appending one skips any pending sibling so the user can
  -- "toggle" their intent within the same draft publish.
  if p_operation in ('publish_content', 'unpublish') then
    update app_public.publish_operation
    set status = 'skipped',
        error_reason = case
          when p_operation = 'publish_content'
            then 'superseded by publish_content'
          else 'superseded by unpublish'
        end,
        updated_at = now()
    where publish_id = v_publish_id and tree = p_tree
      and target_id = p_target_id
      and operation in ('publish_content', 'unpublish')
      and operation <> p_operation
      and status = 'pending';
  end if;

  -- Rule B: when appending a mutation on a target with a pending add in the
  -- same publish, queue it as skipped; apply_op_add already publishes the
  -- live final state, so the mutation is redundant AND its
  -- expected_prior_state would compare against a transient never-published
  -- state. We still record the row (so an audit / debug user can see what
  -- was superseded) but it won't run.
  if p_operation in ('move', 'rename_slug', 'update_metadata') then
    select exists(
      select 1 from app_public.publish_operation po
      where po.publish_id = v_publish_id and po.tree = p_tree
        and po.target_id = p_target_id and po.operation = 'add'
        and po.status = 'pending'
    ) into v_has_prior_add;
    if v_has_prior_add then
      v_status := 'skipped';
      v_error_reason := 'superseded: covered by pending add for this target';
    end if;
  end if;

  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, payload, expected_prior_state,
     status, error_reason, created_by)
  values
    (v_publish_id, p_tree, p_operation, p_target_id, p_payload,
     p_expected_prior_state, v_status, v_error_reason,
     app_public.current_user_id())
  on conflict (publish_id, tree, target_id, operation)
  do update set
    payload = excluded.payload,
    -- A repeated delete (after a restore) carries the state to restore next time.
    expected_prior_state = case when p_operation = 'delete' then excluded.expected_prior_state
      else coalesce(app_public.publish_operation.expected_prior_state, excluded.expected_prior_state) end,
    status = excluded.status,
    error_reason = excluded.error_reason,
    created_by = excluded.created_by,
    created_via = excluded.created_via,
    updated_at = now();

  -- Track every editor who participated, even if dedup overrode their op.
  perform app_private.add_publish_contributor(v_publish_id);

  return v_publish_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

-- Final-pass sweep: re-applies Rules A, B, C across the whole publish in one
-- shot. Idempotent. Called by submit_publish as a safety net for sequences
-- that bypassed the per-op trigger path.
-- Nested loops stay off: a fresh publish has no statistics yet, and joining 5,000 operations
-- to themselves row by row took 6.3 s instead of 12 ms.
create or replace function app_private.cleanup_publish_ops(
  p_publish_id uuid
) returns void as $$
begin
  -- Rules A and C: a pending delete skips the target's other ops and the content op of its document.
  with deletes as materialized (
    select po.tree, po.target_id,
           nullif(po.expected_prior_state->>'document_id', '')::uuid as doc_id
    from app_public.publish_operation po
    where po.publish_id = p_publish_id
      and po.operation = 'delete'
      and po.status = 'pending'
  ), superseded as (
    select po.id
    from deletes d
    join app_public.publish_operation po on po.tree = d.tree and po.target_id = d.target_id
    where po.publish_id = p_publish_id and po.status = 'pending' and po.operation <> 'delete'
    union
    select po.id
    from deletes d
    join app_public.document_variant v on v.document_id = d.doc_id
    join app_public.publish_operation po on po.target_id = v.id
    where po.publish_id = p_publish_id and po.status = 'pending' and po.operation = 'publish_content'
  )
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = coalesce(po.error_reason, 'superseded by delete'),
      updated_at = now()
  from superseded s
  where po.id = s.id;

  -- Rule B: apply_op_add publishes the final shape, so a pending add covers the target's mutations.
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = coalesce(po.error_reason, 'superseded: covered by pending add for this target'),
      updated_at = now()
  where po.publish_id = p_publish_id
    and po.status = 'pending'
    and po.operation in ('move', 'rename_slug', 'update_metadata')
    and (po.tree, po.target_id) in (
      select a.tree, a.target_id
      from app_public.publish_operation a
      where a.publish_id = p_publish_id and a.operation = 'add' and a.status = 'pending'
    );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public set enable_nestloop = off;

grant execute on function app_private.append_to_current_publish(app_public.publish_tree_kind, app_public.publish_op_kind, uuid, jsonb, jsonb) to ":DB_ROLE_USER";


create or replace function app_public.draft_publish() returns app_public.publish
stable
begin atomic
  select * from app_public.publish where status = 'draft' limit 1;
end;

comment on function app_public.draft_publish() is 'Returns the current global draft publish, or null if none exists. Read-only.';
grant execute on function app_public.draft_publish() to ":DB_ROLE_USER";


create or replace function app_public.latest_submitted_publish() returns app_public.publish
stable
begin atomic
  select * from app_public.publish
  where submitted_at is not null
  order by submitted_at desc
  limit 1;
end;

comment on function app_public.latest_submitted_publish() is 'The most recently submitted publish (pending/applying/applied/failed), or null.';
grant execute on function app_public.latest_submitted_publish() to ":DB_ROLE_USER";


create or replace function app_public.current_draft_publish() returns app_public.publish as $$
declare
  result app_public.publish;
  v_publish_id uuid;
begin
  perform app_private.assert_content_write();

  v_publish_id := app_private.get_or_create_current_publish();
  select * into result from app_public.publish where id = v_publish_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.current_draft_publish() is 'Returns the caller''s open draft publish, creating one if none exists.';
grant execute on function app_public.current_draft_publish() to ":DB_ROLE_USER";


create or replace function app_public.queue_variant_publish_content(
  p_variant_id uuid
) returns app_public.publish_operation as $$
declare
  v_publish_id uuid;
  v_op app_public.publish_operation;
  v_tree app_public.publish_tree_kind;
  v_document_id uuid;
begin
  perform app_private.assert_content_write();

  select document_id into v_document_id
  from app_public.document_variant where id = p_variant_id;
  if v_document_id is null then
    raise exception 'document_variant % does not exist', p_variant_id;
  end if;
  -- Orphan documents (not in either tree, typically test fixtures) default
  -- to `'document'`; real workflows always go through add_tree_node /
  -- add_symbol_node first.
  v_tree := coalesce(
    app_private.tree_kind_for_document(v_document_id),
    'document'::app_public.publish_tree_kind
  );

  v_publish_id := app_private.append_to_current_publish(
    v_tree, 'publish_content', p_variant_id, '{}'::jsonb, null
  );

  select * into v_op
  from app_public.publish_operation
  where publish_id = v_publish_id
    and tree = v_tree
    and target_id = p_variant_id
    and operation = 'publish_content';

  return v_op;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_variant_publish_content(uuid) is 'Adds a publish_content op for the given document variant to the caller''s draft publish.';
grant execute on function app_public.queue_variant_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_variant_unpublish(
  p_variant_id uuid
) returns app_public.publish_operation as $$
declare
  v_publish_id uuid;
  v_op app_public.publish_operation;
  v_tree app_public.publish_tree_kind;
  v_document_id uuid;
begin
  perform app_private.assert_content_write();

  select document_id into v_document_id
  from app_public.document_variant where id = p_variant_id;
  if v_document_id is null then
    raise exception 'document_variant % does not exist', p_variant_id;
  end if;
  v_tree := coalesce(
    app_private.tree_kind_for_document(v_document_id),
    'document'::app_public.publish_tree_kind
  );

  v_publish_id := app_private.append_to_current_publish(
    v_tree, 'unpublish', p_variant_id, '{}'::jsonb, null
  );

  select * into v_op
  from app_public.publish_operation
  where publish_id = v_publish_id
    and tree = v_tree
    and target_id = p_variant_id
    and operation = 'unpublish';

  return v_op;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_variant_unpublish(uuid) is 'Adds an unpublish op for the given document variant to the caller''s draft publish. The variant is unpublished when the draft publish is submitted. Mutually exclusive with publish_content on the same variant.';
grant execute on function app_public.queue_variant_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_public.queue_publish_content(
  p_document_id uuid
) returns app_public.publish_operation as $$
declare
  v_variant_id uuid;
begin
  v_variant_id := app_private.baseline_variant_id(p_document_id);
  if v_variant_id is null then
    raise exception 'document % has no variants', p_document_id;
  end if;
  return app_public.queue_variant_publish_content(v_variant_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.queue_publish_content(uuid) is 'Adds a `publish_content` op for the document''s default variant. Convenience wrapper around `queueVariantPublishContent`.';
grant execute on function app_public.queue_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_private.assert_publisher() returns void as $$
begin
  perform app_private.assert_permission('document_publish');
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.assert_publisher() to ":DB_ROLE_USER";


create or replace function app_private.publish_op_selected(
  p_op_id uuid,
  p_op_ids uuid[],
  p_exclude_op_ids uuid[]
) returns boolean
language sql immutable as $$
  select (p_op_ids is null or p_op_id = any (p_op_ids))
    and p_op_id <> all (coalesce(p_exclude_op_ids, '{}'))
$$;

comment on function app_private.publish_op_selected(uuid, uuid[], uuid[]) is 'Whether a pending op is in a publish selection: in `p_op_ids` (null: every op) and not in `p_exclude_op_ids`.';


create or replace function app_public.submit_publish(
  p_publish_id uuid,
  p_comment text default null,
  p_op_ids uuid[] default null,
  p_exclude_op_ids uuid[] default null
) returns app_public.publish as $$
declare
  result app_public.publish;
  v_draft app_public.publish;
  v_pending_count int;
  v_selected_ids uuid[];
begin
  perform app_private.assert_publisher();

  select * into v_draft
  from app_public.publish
  where id = p_publish_id and status = 'draft'
  for update;

  if v_draft.id is null then
    raise exception 'Publish % is not in draft status', p_publish_id;
  end if;

  -- Safety-net sweep: re-run supersession rules across the publish before we
  -- decide what is pending. Catches any sequence the per-op trigger path missed.
  perform app_private.cleanup_publish_ops(p_publish_id);

  -- One scan: total pending, and the subset matching the requested ids.
  -- Requested ids that became skipped (or never belonged) drop out silently.
  select
    count(*),
    coalesce(array_agg(id) filter (
      where app_private.publish_op_selected(id, p_op_ids, p_exclude_op_ids)
    ), '{}')
  into v_pending_count, v_selected_ids
  from app_public.publish_operation
  where publish_id = p_publish_id and status = 'pending';

  if v_pending_count = 0 then
    raise exception 'Publish % has no pending operations to submit', p_publish_id;
  end if;

  if cardinality(v_selected_ids) = 0 then
    raise exception 'No pending operations selected to submit for publish %', p_publish_id;
  end if;

  if cardinality(v_selected_ids) = v_pending_count then
    -- Whole draft: transition it in place.
    update app_public.publish
    set status = 'pending',
        comment = coalesce(p_comment, comment),
        submitted_at = now(),
        submitted_by = app_public.current_user_id(),
        submitted_via = app_public.current_client_id(),
        updated_at = now()
    where id = p_publish_id
    returning * into result;
  else
    -- Partial: split the selected ops into a new pending publish; the
    -- unselected pending ops (and any skipped audit rows) stay in the draft so
    -- get_or_create_current_publish keeps listing them for a later submit.
    insert into app_public.publish
      (status, comment, created_by, submitted_by, submitted_via, submitted_at, contributors)
    values
      ('pending', p_comment, v_draft.created_by, app_public.current_user_id(),
       app_public.current_client_id(), now(), v_draft.contributors)
    returning * into result;

    update app_public.publish_operation
    set publish_id = result.id, updated_at = now()
    where id = any(v_selected_ids);

    perform app_private.cleanup_publish_ops(result.id);
  end if;

  -- Apply copies content as it is then; these fingerprints fail ops whose content changed after submit.
  update app_public.publish_operation
  set expected_prior_state = app_private.publish_content_fingerprint(tree, target_id)
  where publish_id = result.id and status = 'pending' and operation = 'publish_content';

  perform graphile_worker.add_job(
    'applyPublish',
    json_build_object('publishId', result.id),
    job_key := 'apply-publish:' || result.id,
    job_key_mode := 'replace',
    max_attempts := 3,
    queue_name := 'publish'
  );

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.submit_publish(uuid, text, uuid[], uuid[]) is 'Submits a draft publish for immediate apply. Selects the pending ops in `pOpIds` (null: all of them) minus `pExcludeOpIds`, so a paged client can submit everything but a few deselected ops. Submitting every pending op transitions the draft; a subset splits the selected ops into a new pending publish and leaves the rest in the draft for a later submit.';
grant execute on function app_public.submit_publish(uuid, text, uuid[], uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.publishes_finished_since(p_since timestamptz)
returns setof app_public.publish stable
begin atomic
  select p.* from app_public.publish p
  where p.applied_at > p_since
  order by p.applied_at, p.id;
end;

comment on function app_public.publishes_finished_since(timestamptz) is E'@behavior +queryField:resource:list -queryField:resource:connection\nPublishes that finished, applied or failed, after `since`, oldest first: what a subscriber missed while it was disconnected.';
grant execute on function app_public.publishes_finished_since(timestamptz) to ":DB_ROLE_USER";
