create or replace function app_private.document_tree_publish_op_trigger() returns trigger
security definer language plpgsql as $$
declare
  v_tree constant app_public.publish_tree_kind := 'document';
  v_user_id text := app_public.current_user_id();
  v_baseline_variant_id uuid;
begin
  if v_user_id is null then return coalesce(NEW, OLD); end if;

  if TG_OP = 'INSERT' then
    perform app_private.append_to_current_publish(
      v_tree, 'add', NEW.id,
      jsonb_build_object(
        'parent_id', NEW.parent_id,
        'slug', NEW.slug,
        'name', NEW.name,
        'type', NEW.type,
        'node_type', NEW.node_type,
        'order_index', NEW.order_index,
        'document_id', NEW.document_id
      )
    );
    -- New document nodes need their content published too — queue against
    -- the baseline variant (target_id semantics: publish_content target = variant.id).
    if NEW.node_type = 'document' and NEW.document_id is not null then
      v_baseline_variant_id := app_private.baseline_variant_id(NEW.document_id);
      if v_baseline_variant_id is not null then
        perform app_private.append_to_current_publish(
          v_tree, 'publish_content', v_baseline_variant_id, '{}'::jsonb, null
        );
      end if;
    end if;
    return NEW;
  end if;

  if TG_OP = 'DELETE' then
    -- `document_id` enables Rule C in append_to_current_publish (cascade-skip
    -- the matching publish_content op, which has a different target_id).
    -- `name` carries through for publish_operation_deleted_node fallback when
    -- the page was never published (deleted_subtree_snapshot stays null).
    -- The full final row (incl. order_index/type) is captured so the add+delete
    -- cancel path can fold it onto the skipped add op for restore.
    perform app_private.append_to_current_publish(
      v_tree, 'delete', OLD.id, '{}'::jsonb,
      jsonb_build_object(
        'slug', OLD.slug,
        'name', OLD.name,
        'parent_id', OLD.parent_id,
        'node_type', OLD.node_type,
        'document_id', OLD.document_id,
        'order_index', OLD.order_index,
        'type', OLD.type
      )
    );
    return OLD;
  end if;

  if OLD.parent_id is distinct from NEW.parent_id
     or OLD.order_index is distinct from NEW.order_index then
    perform app_private.append_to_current_publish(
      v_tree, 'move', NEW.id,
      jsonb_build_object(
        'new_parent_id', NEW.parent_id,
        'new_order_index', NEW.order_index
      ),
      jsonb_build_object(
        'parent_id', OLD.parent_id,
        'order_index', OLD.order_index
      )
    );
  end if;

  if OLD.slug is distinct from NEW.slug and NEW.node_type = 'document' then
    perform app_private.append_to_current_publish(
      v_tree, 'rename_slug', NEW.id,
      jsonb_build_object('new_slug', NEW.slug),
      jsonb_build_object('slug', OLD.slug)
    );
  end if;

  if OLD.name is distinct from NEW.name or OLD.type is distinct from NEW.type then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name, 'type', NEW.type),
      jsonb_build_object('name', OLD.name, 'type', OLD.type)
    );
  end if;

  return NEW;
end;
$$;

drop trigger if exists document_tree_publish_op on app_public.document_tree;
create trigger document_tree_publish_op
  after insert or update or delete on app_public.document_tree
  for each row execute function app_private.document_tree_publish_op_trigger();


create or replace function app_private.document_variant_data_publish_op_trigger() returns trigger
security definer language plpgsql as $$
declare
  v_user_id text := app_public.current_user_id();
  v_tree app_public.publish_tree_kind;
begin
  if v_user_id is null then return NEW; end if;
  -- `content_hash` only changes when the static content semantically changed
  -- (the persistence layer skips updating it on no-op sync / debounce / GC
  -- writes). Bytea churn on `data` is intentionally ignored.
  if NEW.content_hash is not distinct from OLD.content_hash then
    return NEW;
  end if;
  v_tree := app_private.tree_kind_for_document(NEW.document_id);
  if v_tree is null then
    return NEW;
  end if;

  perform app_private.append_to_current_publish(
    v_tree, 'publish_content', NEW.id, '{}'::jsonb, null
  );

  return NEW;
end;
$$;

drop trigger if exists document_variant_data_publish_op on app_public.document_variant;
create trigger document_variant_data_publish_op
  after update of content_hash on app_public.document_variant
  for each row execute function app_private.document_variant_data_publish_op_trigger();


create or replace function app_private.symbol_tree_publish_op_trigger() returns trigger
security definer language plpgsql as $$
declare
  v_tree constant app_public.publish_tree_kind := 'symbol';
  v_user_id text := app_public.current_user_id();
begin
  if v_user_id is null then return coalesce(NEW, OLD); end if;

  if TG_OP = 'INSERT' then
    perform app_private.append_to_current_publish(
      v_tree, 'add', NEW.id,
      jsonb_build_object(
        'parent_id', NEW.parent_id,
        'slug', NEW.slug,
        'node_type', NEW.node_type,
        'order_index', NEW.order_index,
        'document_id', NEW.document_id,
        'name', NEW.name
      )
    );
    -- Unlike document_tree, symbols deliberately do NOT auto-queue a
    -- publish_content here: a symbol's content snapshot (current_content) is
    -- populated only when its Hocuspocus room syncs, which for the
    -- createSymbolFromNode flow lands after this insert. The publish_content op
    -- is queued by that sync (content_hash null->hash), so it never exists
    -- before its content is ready — avoiding apply_publish_content's
    -- "never synced" failure.
    return NEW;
  end if;

  if TG_OP = 'DELETE' then
    -- `document_id` enables Rule C in append_to_current_publish (cascade-skip
    -- the matching publish_content op, which has a different target_id).
    -- `name` carries through for publish_operation_deleted_node fallback —
    -- symbol delete doesn't snapshot published_tree (no mirror row exists).
    -- `order_index` lets the add+delete cancel path fold the final shape onto
    -- the skipped add op for restore (symbols have no `type` column).
    perform app_private.append_to_current_publish(
      v_tree, 'delete', OLD.id, '{}'::jsonb,
      jsonb_build_object(
        'slug', OLD.slug,
        'name', OLD.name,
        'parent_id', OLD.parent_id,
        'node_type', OLD.node_type,
        'document_id', OLD.document_id,
        'order_index', OLD.order_index
      )
    );
    return OLD;
  end if;

  if OLD.parent_id is distinct from NEW.parent_id
     or OLD.order_index is distinct from NEW.order_index then
    perform app_private.append_to_current_publish(
      v_tree, 'move', NEW.id,
      jsonb_build_object(
        'new_parent_id', NEW.parent_id,
        'new_order_index', NEW.order_index
      ),
      jsonb_build_object(
        'parent_id', OLD.parent_id,
        'order_index', OLD.order_index
      )
    );
  end if;

  if OLD.slug is distinct from NEW.slug and NEW.node_type = 'symbol' then
    perform app_private.append_to_current_publish(
      v_tree, 'rename_slug', NEW.id,
      jsonb_build_object('new_slug', NEW.slug),
      jsonb_build_object('slug', OLD.slug)
    );
  end if;

  if OLD.name is distinct from NEW.name then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name),
      jsonb_build_object('name', OLD.name)
    );
  end if;

  return NEW;
end;
$$;

drop trigger if exists symbol_tree_publish_op on app_public.symbol_tree;
create trigger symbol_tree_publish_op
  after insert or update or delete on app_public.symbol_tree
  for each row execute function app_private.symbol_tree_publish_op_trigger();


create or replace function app_private.publish_carry_on_failure_trigger() returns trigger
security definer language plpgsql as $$
declare
  v_draft_id uuid;
  v_max_attempts constant int := 3;
begin
  -- Fire only on transitions INTO 'failed' (and not when an already-failed
  -- row is otherwise updated).
  if OLD.status = 'failed' or NEW.status <> 'failed' then return NEW; end if;

  -- Skip the whole carry if no failed ops are still under the attempt cap.
  -- Otherwise we'd materialise an empty draft every time a poison-pill
  -- publish failed.
  if not exists (
    select 1 from app_public.publish_operation
    where publish_id = NEW.id
      and status = 'failed'
      and attempt_count < v_max_attempts
  ) then
    return NEW;
  end if;

  -- Find-or-create the global draft. Concurrent worker / trigger interleavings
  -- are serialised by the FOR UPDATE on the (at most one) draft row.
  select id into v_draft_id
  from app_public.publish where status = 'draft' for update;
  if v_draft_id is null then
    insert into app_public.publish (status, created_by)
    values ('draft', NEW.created_by)
    returning id into v_draft_id;
  end if;

  -- Carry each just-failed op into the draft as pending, with attempt_count
  -- bumped. ON CONFLICT DO NOTHING handles the edge case where the draft
  -- already has an op for the same target (e.g. an in-flight edit landed
  -- concurrently).
  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, payload, expected_prior_state,
     created_by, status, attempt_count)
  select
    v_draft_id, tree, operation, target_id, payload, expected_prior_state,
    created_by, 'pending', attempt_count + 1
  from app_public.publish_operation
  where publish_id = NEW.id
    and status = 'failed'
    and attempt_count < v_max_attempts
  on conflict (publish_id, tree, target_id, operation) do nothing;

  return NEW;
end;
$$;

drop trigger if exists publish_carry_on_failure on app_public.publish;
create trigger publish_carry_on_failure
  after update of status on app_public.publish
  for each row execute function app_private.publish_carry_on_failure_trigger();


-- Deleting a variant leaves its publish_content / unpublish ops dangling
-- (target_id = variant.id, but there's no FK to enforce the cleanup). Skip
-- them proactively rather than waiting for the apply-time null-variant check
-- in apply_publish_content / apply_unpublish. Mirrors cascade_published_delete
-- and Rule C in append_to_current_publish. Fires for both the editor path
-- (delete_document_variant) and the document -> document_variant FK cascade.
--
-- A variant's ops carry the variant's tree kind (tree_kind_for_document), so a
-- symbol variant's ops are tagged 'symbol'. Listing both enum values (rather
-- than dropping the predicate) covers either kind while still letting the
-- planner use publish_operation_target_idx (tree, target_id, status).
create or replace function app_private.variant_delete_skip_publish_ops_trigger() returns trigger
security definer language plpgsql as $$
begin
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = 'superseded: variant deleted',
      updated_at = now()
  from app_public.publish p
  where po.publish_id = p.id
    and p.status in ('draft', 'pending', 'applying')
    and po.status = 'pending'
    and po.tree in ('document', 'symbol')
    and po.operation in ('publish_content', 'unpublish')
    and po.target_id = OLD.id;

  return OLD;
end;
$$;

drop trigger if exists _500_skip_publish_ops_on_variant_delete on app_public.document_variant;
create trigger _500_skip_publish_ops_on_variant_delete
  after delete on app_public.document_variant
  for each row execute function app_private.variant_delete_skip_publish_ops_trigger();
