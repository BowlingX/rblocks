-- Asset leaves are re-linked only while the asset is still `ready`; purged or
-- expired ones drop out of the manifest instead of failing the restore, as do
-- leaves whose document was deleted permanently.
create or replace function app_private.restore_source_available(
  p_tree app_public.tree_kind,
  p_src jsonb
) returns boolean as $$
  select p_src->>'node_type' = 'folder'
    or case when p_tree = 'asset'
      then exists (
        select 1 from app_public.asset a
        where a.id = nullif(p_src->>'asset_id', '')::uuid and a.state = 'ready'
      )
      else exists (
        select 1 from app_public.document d
        where d.id = nullif(p_src->>'document_id', '')::uuid
      )
    end
$$ language sql stable security definer set search_path = pg_catalog, public;

-- Parents-first manifest of the node and the descendants deleted together
-- with it (same deletion timestamp), so a cascade restores as a unit while
-- children trashed on their own earlier stay in the trash. The trail guards
-- against parent cycles left behind by restore + move + delete sequences.
create or replace function app_private.restore_manifest(
  p_tree app_public.tree_kind,
  p_node_id uuid
) returns jsonb as $$
declare
  v_manifest jsonb;
begin
  with recursive
  src as (
    select s.target_id, s.src, s.deleted_at from app_private.restore_sources(p_tree) s
  ),
  closure as (
    select s.target_id, s.src, s.deleted_at, 0 as depth, array[s.target_id] as trail
    from src s
    where s.target_id = p_node_id
      and app_private.restore_source_available(p_tree, s.src)
    union all
    select c.target_id, c.src, t.deleted_at, t.depth + 1, t.trail || c.target_id
    from src c
    join closure t on nullif(c.src->>'parent_id', '')::uuid = t.target_id
    where c.deleted_at = t.deleted_at
      and c.target_id <> all(t.trail)
      and app_private.restore_source_available(p_tree, c.src)
  )
  select jsonb_agg(jsonb_build_object('id', target_id, 'src', src) order by depth, target_id)
  into v_manifest
  from closure;

  -- Fallback: a document page deleted with no recorded op (e.g. a cascade by a
  -- session with no user id) that still has its published_tree mirror row.
  if v_manifest is null and p_tree = 'document' then
    select jsonb_build_array(jsonb_build_object(
      'id', pt.id,
      'src', jsonb_build_object(
        'parent_id',   pt.parent_id,
        'slug',        pt.slug,
        'name',        pt.name,
        'type',        pt.type,
        'node_type',   pt.node_type,
        'order_index', pt.order_index,
        'document_id', pt.document_id
      )
    ))
    into v_manifest
    from app_public.published_tree pt
    where pt.id = p_node_id;
  end if;

  return v_manifest;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.is_unpublished(p_variant_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((
    select h.action = 'unpublish' and exists (
      select 1 from app_public.publish_operation po
      where po.publish_id = h.publish_id
        and po.target_id = p_variant_id
        and po.operation = 'unpublish'
        and po.status = 'applied'
    )
    from app_public.document_publish_history h
    where h.variant_id = p_variant_id
    order by h.created_at desc, h.id desc
    limit 1
  ), false)
$$;

comment on function app_private.is_unpublished(uuid) is 'True if a variant was last taken offline by unpublishing it, rather than by deleting its page or symbol.';


create or replace function app_private.requeue_offline_variants(
  p_tree app_public.publish_tree_kind,
  p_document_id uuid
) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  select app_private.append_to_current_publish(p_tree, 'publish_content', v.id, '{}'::jsonb, null)
  from app_public.document_variant v
  where v.document_id = p_document_id
    and v.published_data is null
    and v.current_content is not null
    and exists (select 1 from app_public.document_publish_history h where h.variant_id = v.id)
    and not app_private.is_unpublished(v.id)
$$;

comment on function app_private.requeue_offline_variants(app_public.publish_tree_kind, uuid) is 'Queues the content of every variant that went offline with the published delete of a node, so publishing its restore brings them all back. Variants unpublished on their own before stay offline.';


create or replace function app_private.restore_deleted_node_impl(
  p_node_id uuid,
  p_tree app_public.tree_kind,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns uuid as $$
declare
  v_table regclass := format('app_public.%s_tree', p_tree)::regclass;
  v_permission app_public.permission := case when p_tree = 'asset' then 'asset_write' else 'content_write' end;
  v_exists boolean;
  v_manifest jsonb;
  v_entry jsonb;
  v_src jsonb;
  v_id uuid;
  v_parent uuid;
  v_slug text;
  v_name text;
  v_type text;
  v_node_type text;
  v_ref uuid;
  v_synced_variant uuid;
  v_ref_column text := case when p_tree = 'asset' then 'asset_id' else 'document_id' end;
  v_order text;
  v_is_root boolean;
  v_parent_live boolean;
  v_draft uuid;
  v_ids uuid[] := '{}';
begin
  perform app_private.assert_permission(v_permission);

  perform app_private.lock_tree(v_table, p_shared => true);
  execute format('select exists(select 1 from %s where id = $1)', v_table)
    into v_exists using p_node_id;
  if v_exists then
    raise exception 'Tree node % is already present (not deleted)', p_node_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  v_manifest := app_private.restore_manifest(p_tree, p_node_id);
  if v_manifest is null then
    raise exception 'No restore source found for node %', p_node_id
      using errcode = 'no_data_found';
  end if;

  perform set_config('app.tree_events_deferred', 'on', true);

  for v_entry in select * from jsonb_array_elements(v_manifest)
  loop
    v_id := (v_entry->>'id')::uuid;

    execute format('select exists(select 1 from %s where id = $1)', v_table)
      into v_exists using v_id;
    if v_exists then
      continue;
    end if;

    v_src := v_entry->'src';
    v_is_root := (v_id = p_node_id);

    v_parent := case
      when v_is_root and p_restore_to_root then null
      when v_is_root and p_target_parent_id is not null then p_target_parent_id
      else nullif(v_src->>'parent_id', '')::uuid
    end;
    v_slug := case
      when v_is_root and p_new_slug is not null then p_new_slug
      else v_src->>'slug'
    end;
    v_name := case
      when v_is_root and p_new_name is not null then p_new_name
      else coalesce(v_src->>'name', '')
    end;
    v_node_type := coalesce(v_src->>'node_type', 'document');
    v_ref := nullif(v_src->>v_ref_column, '')::uuid;
    v_order := coalesce(v_src->>'order_index', 'a0');

    if v_is_root and v_parent is not null then
      execute format('select exists(select 1 from %s where id = $1)', v_table)
        into v_parent_live using v_parent;
      if not v_parent_live then
        raise exception 'Parent % of restored node % no longer exists; pass a target parent', v_parent, p_node_id
          using errcode = 'foreign_key_violation';
      end if;
    end if;

    if p_tree = 'document' then
      v_type := v_src->>'type';
      perform app_private.add_document_node_with_id_impl(
        v_id, v_parent, v_slug, v_node_type::app_public.document_tree_node_type,
        v_ref, v_order, v_name, v_type, v_src->>'icon'
      );
    else
      perform app_private.add_tree_node_with_id_impl(
        v_table, v_id, v_parent, v_slug, v_ref, v_order, v_node_type, v_name,
        p_ref_column => v_ref_column, p_permission => v_permission,
        p_icon => v_src->>'icon'
      );
      -- Symbol inserts queue no publish_content (see symbol_tree_publish_op_trigger).
      if p_tree = 'symbol' then
        v_synced_variant := app_private.synced_baseline_variant_id(v_ref);
        if v_synced_variant is not null and not app_private.is_unpublished(v_synced_variant) then
          perform app_private.append_to_current_publish(
            'symbol', 'publish_content', v_synced_variant, '{}'::jsonb, null
          );
        end if;
      end if;
    end if;

    if p_tree in ('document', 'symbol') then
      perform app_private.requeue_offline_variants(p_tree::text::app_public.publish_tree_kind, v_ref);
    end if;

    v_ids := v_ids || v_id;
  end loop;

  -- Drop any still-pending delete op for the restored nodes so the draft does
  -- not re-delete them. No-op for the add-then-delete case (no delete op) and
  -- for already-applied deletes (the re-insert queued a fresh add instead).
  -- Templates and assets never publish, so they must not materialise a draft.
  if p_tree in ('document', 'symbol') then
    v_draft := app_private.get_or_create_current_publish();
    if v_draft is not null then
      update app_public.publish_operation
      set status = 'skipped',
          error_reason = 'superseded by restore',
          updated_at = now()
      where publish_id = v_draft
        and tree = p_tree::text::app_public.publish_tree_kind
        and operation = 'delete'
        and status = 'pending'
        and target_id = any(v_ids);
    end if;
  end if;

  perform set_config('app.tree_events_deferred', '', true);
  perform pg_notify(
    format('%s_tree:all', p_tree),
    json_build_object('event', 'subtree', 'id', p_node_id)::text
  );

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.restore_deleted_node_impl(uuid, app_public.tree_kind, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_tree_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.document_tree as $$
declare
  result app_public.document_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'document', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.document_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean, text) is 'Restores a deleted page node or folder and its subtree, re-creating the rows with their original ids; relinking clears the documents'' soft-delete marker. Pass `targetParentId` to re-home when the original parent is gone, `newSlug` on a slug collision, `newName` on a folder-name collision, or `restoreToRoot` to re-home at the top level.';

grant execute on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_symbol_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.symbol_tree as $$
declare
  result app_public.symbol_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'symbol', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.symbol_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean, text) is 'Restores a deleted symbol node or folder and its subtree, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_template_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.template_tree as $$
declare
  result app_public.template_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'template', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.template_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_template_node(uuid, uuid, text, boolean, text) is 'Restores a deleted template node or folder and its subtree from the deletion audit log, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_template_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_asset_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false,
  p_new_name text default null
) returns app_public.asset_tree as $$
declare
  result app_public.asset_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'asset', p_target_parent_id, p_new_slug, p_restore_to_root, p_new_name
  );
  select * into result from app_public.asset_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_deleted_asset_node(uuid, uuid, text, boolean, text) is 'Restores a deleted asset node or folder and its subtree from the deletion audit log; re-linking clears the assets'' soft-delete marker. Assets already deleted permanently are skipped. Requires `asset_write`. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`.';

grant execute on function app_public.restore_deleted_asset_node(uuid, uuid, text, boolean, text) to ":DB_ROLE_USER";


create or replace function app_public.revert_publish_operation(
  p_op_id uuid
) returns app_public.document_tree as $$
declare
  v_op app_public.publish_operation;
  v_before jsonb;
  result app_public.document_tree;
begin
  perform app_private.assert_content_write();

  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op.id is null then
    raise exception 'Publish operation % not found', p_op_id using errcode = 'no_data_found';
  end if;
  if v_op.tree <> 'document' then
    raise exception 'Operation % is not a document-tree op', p_op_id;
  end if;

  v_before := v_op.before_tree_state;
  if v_before is null then
    raise exception 'Operation % has no captured prior state to revert to', p_op_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  case v_op.operation
    when 'rename_slug' then
      perform app_public.rename_tree_node_slug(v_op.target_id, v_before->>'slug');
    when 'move' then
      perform app_public.move_tree_node(
        v_op.target_id, nullif(v_before->>'parent_id', '')::uuid, v_before->>'order_index'
      );
    when 'update_metadata' then
      perform app_public.rename_tree_node_name(v_op.target_id, coalesce(v_before->>'name', ''));
      update app_public.document_tree
      set type = v_before->>'type', icon = v_before->>'icon', updated_at = now()
      where id = v_op.target_id;
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.document_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.revert_publish_operation(uuid) is 'Reverts an applied document-tree move / rename_slug / update_metadata operation, queuing the inverse operation into the draft.';

grant execute on function app_public.revert_publish_operation(uuid) to ":DB_ROLE_USER";


create or replace function app_public.revert_symbol_publish_operation(
  p_op_id uuid
) returns app_public.symbol_tree as $$
declare
  v_op app_public.publish_operation;
  v_before jsonb;
  result app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op.id is null then
    raise exception 'Publish operation % not found', p_op_id using errcode = 'no_data_found';
  end if;
  if v_op.tree <> 'symbol' then
    raise exception 'Operation % is not a symbol-tree op', p_op_id;
  end if;

  v_before := v_op.before_tree_state;
  if v_before is null then
    raise exception 'Operation % has no captured prior state to revert to', p_op_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  case v_op.operation
    when 'rename_slug' then
      perform app_public.rename_symbol_node_slug(v_op.target_id, v_before->>'slug');
    when 'move' then
      perform app_public.move_symbol_node(
        v_op.target_id, nullif(v_before->>'parent_id', '')::uuid, v_before->>'order_index'
      );
    when 'update_metadata' then
      perform app_public.update_symbol_node(
        v_op.target_id, coalesce(v_before->>'name', ''), null, v_before->>'icon'
      );
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.symbol_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.revert_symbol_publish_operation(uuid) is 'Reverts an applied symbol-tree operation, queuing the inverse operation into the draft.';

grant execute on function app_public.revert_symbol_publish_operation(uuid) to ":DB_ROLE_USER";


create or replace function app_public.restore_document_content(
  p_history_id uuid,
  p_variant_id uuid default null
) returns app_public.document_variant as $$
declare
  v_hist app_public.document_publish_history;
  v_target_variant uuid;
  result app_public.document_variant;
begin
  perform app_private.assert_content_write();

  select * into v_hist from app_public.document_publish_history where id = p_history_id for key share;
  if v_hist.id is null then
    raise exception 'Publish history % not found', p_history_id using errcode = 'no_data_found';
  end if;
  if v_hist.action <> 'publish' or v_hist.data is null then
    raise exception 'Publish history % has no restorable content (unpublish entry)', p_history_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  if p_variant_id is not null then
    perform 1 from app_public.document_variant
    where id = p_variant_id and document_id = v_hist.document_id;
    if not found then
      raise exception 'Variant % does not belong to document %', p_variant_id, v_hist.document_id
        using errcode = 'object_not_in_prerequisite_state';
    end if;
  end if;

  v_target_variant := coalesce(p_variant_id, v_hist.variant_id);
  if v_target_variant is null then
    raise exception 'Publish history % has no variant to restore into', p_history_id
      using errcode = 'BL001';
  end if;

  update app_public.document_variant
  set data = v_hist.data,
      current_content = v_hist.content,
      current_metadata = v_hist.metadata,
      content_hash = null,
      updated_at = now()
  where id = v_target_variant;

  perform app_private.sync_variant_refs(v_target_variant, v_hist.ref_kinds, v_hist.ref_ids);

  perform app_public.queue_variant_publish_content(v_target_variant);

  insert into app_private.pending_content_restore (variant_id, history_id)
  values (v_target_variant, v_hist.id)
  on conflict (variant_id) do update
    set history_id = excluded.history_id, created_at = now();

  perform graphile_worker.add_job(
    'forceReloadRoom',
    json_build_object(
      'variantId', v_target_variant,
      'documentId', v_hist.document_id,
      'historyId', v_hist.id,
      'actor', app_private.current_actor_json()
    ),
    -- A running job is not replaced, so restores run in turn and the last one queued lands last.
    queue_name := 'force-reload-room',
    job_key := 'force-reload-room:' || v_target_variant,
    job_key_mode := 'replace'
  );

  select * into result from app_public.document_variant where id = v_target_variant;
  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.restore_document_content(uuid, uuid) is 'Restores a document variant''s content to a previously published version. When the history entry''s original variant was deleted, `pVariantId` selects which existing variant to restore into.';

grant execute on function app_public.restore_document_content(uuid, uuid) to ":DB_ROLE_USER";
