drop function if exists app_public.restore_deleted_tree_node(uuid, uuid, text);
drop function if exists app_public.restore_deleted_symbol_node(uuid, uuid, text);
drop function if exists app_private.restore_deleted_node_impl(uuid, regclass, app_public.publish_tree_kind, uuid, text);

create or replace function app_private.restore_deleted_node_impl(
  p_node_id uuid,
  p_table regclass,
  p_tree app_public.publish_tree_kind,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false
) returns uuid as $$
declare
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
  v_doc uuid;
  v_order text;
  v_is_root boolean;
  v_parent_live boolean;
  v_draft uuid;
  v_ids uuid[] := '{}';
begin
  perform app_private.assert_content_write();

  execute format('select exists(select 1 from %s where id = $1)', p_table)
    into v_exists using p_node_id;
  if v_exists then
    raise exception 'Tree node % is already present (not deleted)', p_node_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- Build the restore manifest (parents-first) from the recorded publish ops.
  -- Per node: the most-recent delete op's expected_prior_state, else its
  -- most-recent (skipped) add op's payload — both carry the node's final shape
  -- (the add+delete cancel path folds intervening edits onto the add payload).
  -- The closure walks parent->child from the root so a recursively-deleted
  -- subtree restores as a unit.
  with recursive
  src_ops as (
    select distinct on (po.target_id)
      po.target_id,
      coalesce(po.expected_prior_state, po.payload) as src
    from app_public.publish_operation po
    where po.tree = p_tree
      and po.operation in ('delete', 'add')
      and coalesce(po.expected_prior_state, po.payload) ? 'slug'
    order by po.target_id, (po.operation = 'delete') desc, po.created_at desc, po.id desc
  ),
  closure as (
    select s.target_id, s.src, 0 as depth
    from src_ops s where s.target_id = p_node_id
    union all
    select c.target_id, c.src, t.depth + 1
    from src_ops c
    join closure t on nullif(c.src->>'parent_id', '')::uuid = t.target_id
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

  if v_manifest is null then
    raise exception 'No restore source found for node %', p_node_id
      using errcode = 'no_data_found';
  end if;

  for v_entry in select * from jsonb_array_elements(v_manifest)
  loop
    v_id := (v_entry->>'id')::uuid;

    execute format('select exists(select 1 from %s where id = $1)', p_table)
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
    v_name := coalesce(v_src->>'name', '');
    v_node_type := coalesce(v_src->>'node_type', 'document');
    v_doc := nullif(v_src->>'document_id', '')::uuid;
    v_order := coalesce(v_src->>'order_index', 'a0');

    if v_is_root and v_parent is not null then
      execute format('select exists(select 1 from %s where id = $1)', p_table)
        into v_parent_live using v_parent;
      if not v_parent_live
         and not (v_manifest @> jsonb_build_array(jsonb_build_object('id', v_parent::text))) then
        raise exception 'Parent % of restored node % no longer exists; pass a target parent', v_parent, p_node_id
          using errcode = 'foreign_key_violation';
      end if;
    end if;

    if v_doc is not null then
      update app_public.document set deleted_at = null, updated_at = now()
      where id = v_doc and deleted_at is not null;
    end if;

    if p_tree = 'document' then
      v_type := v_src->>'type';
      perform app_private.add_document_node_with_id_impl(
        v_id, v_parent, v_slug, v_node_type::app_public.document_tree_node_type,
        v_doc, v_order, v_name, v_type
      );
    else
      perform app_private.add_tree_node_with_id_impl(
        p_table, v_id, v_parent, v_slug, v_doc, v_order, v_node_type, v_name
      );
      -- Symbols don't auto-queue publish_content on insert (their fresh-create
      -- content syncs separately, see symbol_tree_publish_op_trigger), so a
      -- restore must re-queue it explicitly: apply_op_delete cleared the
      -- symbol's published_data when the deletion was published, and the
      -- re-insert alone won't republish it. `current_content` is intact (delete
      -- never clears it), so apply_publish_content won't hit its "never synced"
      -- guard. Document leaves get this from their tree add trigger instead.
      if p_tree = 'symbol' and v_doc is not null then
        perform app_private.append_to_current_publish(
          p_tree, 'publish_content',
          app_private.baseline_variant_id(v_doc), '{}'::jsonb, null
        );
      end if;
    end if;

    v_ids := v_ids || v_id;
  end loop;

  -- Drop any still-pending delete op for the restored nodes so the draft does
  -- not re-delete them. No-op for the add-then-delete case (no delete op) and
  -- for already-applied deletes (the re-insert queued a fresh add instead).
  v_draft := app_private.get_or_create_current_publish();
  if v_draft is not null then
    update app_public.publish_operation
    set status = 'skipped',
        error_reason = 'superseded by restore',
        updated_at = now()
    where publish_id = v_draft
      and tree = p_tree
      and operation = 'delete'
      and status = 'pending'
      and target_id = any(v_ids);
  end if;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;

grant execute on function app_private.restore_deleted_node_impl(uuid, regclass, app_public.publish_tree_kind, uuid, text, boolean) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_tree_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false
) returns app_public.document_tree as $$
declare
  result app_public.document_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'app_public.document_tree', 'document', p_target_parent_id, p_new_slug, p_restore_to_root
  );
  select * into result from app_public.document_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean) is 'Restores a deleted page node and its subtree, re-creating the rows with their original ids and relinking the surviving documents. Pass `targetParentId` to re-home when the original parent is gone, `newSlug` on a slug collision, or `restoreToRoot` to re-home at the top level.';

grant execute on function app_public.restore_deleted_tree_node(uuid, uuid, text, boolean) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_symbol_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null,
  p_restore_to_root boolean default false
) returns app_public.symbol_tree as $$
declare
  result app_public.symbol_tree;
begin
  perform app_private.restore_deleted_node_impl(
    p_node_id, 'app_public.symbol_tree', 'symbol', p_target_parent_id, p_new_slug, p_restore_to_root
  );
  select * into result from app_public.symbol_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean) is 'Restores a deleted symbol node and its subtree, relinking the surviving document.';

grant execute on function app_public.restore_deleted_symbol_node(uuid, uuid, text, boolean) to ":DB_ROLE_USER";


create or replace function app_public.restore_deleted_template_node(
  p_node_id uuid,
  p_target_parent_id uuid default null,
  p_new_slug text default null
) returns app_public.template_tree as $$
declare
  v_exists boolean;
  v_detail app_public.audit_template_detail;
  v_parent uuid;
  v_slug text;
  result app_public.template_tree;
begin
  perform app_private.assert_content_write();

  select exists(select 1 from app_public.template_tree where id = p_node_id)
    into v_exists;
  if v_exists then
    raise exception 'Template node % is already present (not deleted)', p_node_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  select d.* into v_detail
  from app_public.audit_log l
  join app_public.audit_template_detail d on d.audit_id = l.id
  where l.entity_type = 'template'
    and l.action = 'TEMPLATE_DELETED'
    and l.entity_id = p_node_id
  order by l.created_at desc
  limit 1;

  if v_detail.audit_id is null then
    raise exception 'No deletion audit found for template node %', p_node_id
      using errcode = 'no_data_found';
  end if;

  v_parent := coalesce(p_target_parent_id, v_detail.parent_id);
  v_slug := coalesce(p_new_slug, v_detail.slug);

  if v_detail.document_id is not null then
    update app_public.document set deleted_at = null, updated_at = now()
    where id = v_detail.document_id and deleted_at is not null;
  end if;

  perform app_private.add_tree_node_with_id_impl(
    'app_public.template_tree', p_node_id, v_parent, v_slug,
    v_detail.document_id, 'a0', v_detail.node_type, coalesce(v_detail.name, '')
  );

  select * into result from app_public.template_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.restore_deleted_template_node(uuid, uuid, text) is 'Restores a deleted template node, relinking the surviving document.';

grant execute on function app_public.restore_deleted_template_node(uuid, uuid, text) to ":DB_ROLE_USER";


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
      set type = v_before->>'type', updated_at = now()
      where id = v_op.target_id;
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.document_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer;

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
      perform app_public.rename_symbol_node_name(v_op.target_id, coalesce(v_before->>'name', ''));
    else
      raise exception 'Operation % (%) cannot be reverted', p_op_id, v_op.operation;
  end case;

  select * into result from app_public.symbol_tree where id = v_op.target_id;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.revert_symbol_publish_operation(uuid) is 'Reverts an applied symbol-tree operation, queuing the inverse operation into the draft.';

grant execute on function app_public.revert_symbol_publish_operation(uuid) to ":DB_ROLE_USER";


drop function if exists app_public.restore_document_content(uuid);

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

  select * into v_hist from app_public.document_publish_history where id = p_history_id;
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

  perform app_public.queue_variant_publish_content(v_target_variant);

  perform graphile_worker.add_job(
    'forceReloadRoom',
    json_build_object(
      'variantId', v_target_variant,
      'documentId', v_hist.document_id,
      'historyId', v_hist.id,
      'actor', app_private.current_actor_json()
    ),
    job_key := 'force-reload-room:' || v_target_variant,
    job_key_mode := 'replace'
  );

  select * into result from app_public.document_variant where id = v_target_variant;
  return result;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.restore_document_content(uuid, uuid) is 'Restores a document variant''s content to a previously published version. When the history entry''s original variant was deleted, p_variant_id selects which existing variant to restore into.';

grant execute on function app_public.restore_document_content(uuid, uuid) to ":DB_ROLE_USER";
