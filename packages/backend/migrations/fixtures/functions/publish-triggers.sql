create or replace function app_private.document_tree_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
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
    -- New document nodes need their content published too; queue against
    -- the baseline variant (target_id semantics: publish_content target = variant.id).
    -- A never-synced variant queues it from the room sync instead (content_hash null->hash).
    if NEW.node_type = 'document' and NEW.document_id is not null then
      -- Waits for an in-flight first room sync, whose trigger cannot see this uncommitted node.
      -- A restored page whose content was unpublished before the deletion stays offline.
      select case when current_content is not null and not app_private.is_unpublished(id) then id end
      into v_baseline_variant_id
      from app_public.document_variant
      where id = app_private.baseline_variant_id(NEW.document_id)
      for share;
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
        'slug_path', OLD.slug_path,
        'name', OLD.name,
        'parent_id', OLD.parent_id,
        'node_type', OLD.node_type,
        'document_id', OLD.document_id,
        'order_index', OLD.order_index,
        'type', OLD.type,
        'icon', OLD.icon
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

  if OLD.name is distinct from NEW.name or OLD.type is distinct from NEW.type
     or OLD.icon is distinct from NEW.icon then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name, 'type', NEW.type, 'icon', NEW.icon),
      jsonb_build_object('name', OLD.name, 'type', OLD.type, 'icon', OLD.icon)
    );
  end if;

  return NEW;
end;
$$;

create or replace function app_private.tg__lock_draft_publish() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  perform app_private.get_or_create_current_publish();
  return null;
end;
$$;

-- Covers writes that skip lock_tree, such as name and metadata updates.
create or replace trigger _000_lock_draft_publish
  before insert or update or delete on app_public.document_tree
  for each statement execute function app_private.tg__lock_draft_publish();

create or replace trigger document_tree_publish_op
  after insert or update or delete on app_public.document_tree
  for each row execute function app_private.document_tree_publish_op_trigger();


create or replace function app_private.document_variant_data_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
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

create or replace trigger document_variant_data_publish_op
  after update of content_hash on app_public.document_variant
  for each row execute function app_private.document_variant_data_publish_op_trigger();


create or replace function app_private.symbol_tree_publish_op_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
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
    -- Symbols queue publish_content from the room sync (content_hash null->hash),
    -- not here: current_content is empty until then and apply would fail "never synced".
    return NEW;
  end if;

  if TG_OP = 'DELETE' then
    -- `document_id` enables Rule C in append_to_current_publish (cascade-skip
    -- the matching publish_content op, which has a different target_id).
    -- `name` carries through for publish_operation_deleted_node fallback.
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
        'order_index', OLD.order_index,
        'icon', OLD.icon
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

  if OLD.slug is distinct from NEW.slug then
    perform app_private.append_to_current_publish(
      v_tree, 'rename_slug', NEW.id,
      jsonb_build_object('new_slug', NEW.slug),
      jsonb_build_object('slug', OLD.slug)
    );
  end if;

  if OLD.name is distinct from NEW.name or OLD.icon is distinct from NEW.icon then
    perform app_private.append_to_current_publish(
      v_tree, 'update_metadata', NEW.id,
      jsonb_build_object('name', NEW.name, 'icon', NEW.icon),
      jsonb_build_object('name', OLD.name, 'icon', OLD.icon)
    );
  end if;

  return NEW;
end;
$$;

create or replace trigger _000_lock_draft_publish
  before insert or update or delete on app_public.symbol_tree
  for each statement execute function app_private.tg__lock_draft_publish();

create or replace trigger symbol_tree_publish_op
  after insert or update or delete on app_public.symbol_tree
  for each row execute function app_private.symbol_tree_publish_op_trigger();


create or replace function app_private.publish_carry_on_failure_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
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

  v_draft_id := app_private.draft_publish_for_update(NEW.created_by);

  -- Carry each just-failed op into the draft as pending, with attempt_count
  -- bumped. ON CONFLICT DO NOTHING handles the edge case where the draft
  -- already has an op for the same target (e.g. an in-flight edit landed
  -- concurrently). A collection item keeps any pending op of the draft, which
  -- decided its state since; one item never holds two.
  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, payload, expected_prior_state,
     created_by, created_via, status, attempt_count)
  select
    v_draft_id, f.tree, f.operation, f.target_id, f.payload, f.expected_prior_state,
    f.created_by, f.created_via, 'pending', f.attempt_count + 1
  from app_public.publish_operation f
  where f.publish_id = NEW.id
    and f.status = 'failed'
    and f.attempt_count < v_max_attempts
    and not (f.tree = 'collection' and exists (
      select from app_public.publish_operation d
      where d.publish_id = v_draft_id and d.tree = 'collection'
        and d.target_id = f.target_id and d.status = 'pending'
    ))
  on conflict (publish_id, tree, target_id, operation) do nothing;

  return NEW;
end;
$$;

create or replace trigger publish_carry_on_failure
  after update of status on app_public.publish
  for each row execute function app_private.publish_carry_on_failure_trigger();


-- No FK links publish_content / unpublish ops to a variant, so skip them here
-- instead of at apply time (mirrors cascade_published_delete and Rule C).
-- Both tree kinds are listed to keep publish_operation_target_idx usable.
create or replace function app_private.variant_delete_skip_publish_ops_trigger() returns trigger
security definer set search_path = pg_catalog, public language plpgsql as $$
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

create or replace trigger _500_skip_publish_ops_on_variant_delete
  after delete on app_public.document_variant
  for each row execute function app_private.variant_delete_skip_publish_ops_trigger();


-- pg_notify drops duplicate payloads within a transaction, so a bulk change
-- announces each publish once.
create or replace function app_private.tg__graphql_publish_operation()
returns trigger language plpgsql as $$
declare
  v_op app_public.publish_operation := case when TG_OP = 'DELETE' then old else new end;
begin
  if TG_OP = 'UPDATE'
    and new.tree <> 'collection'
    and new.operation = 'publish_content'
    and old.status = 'pending' and new.status = 'pending'
    and old.publish_id = new.publish_id then
    return null;
  end if;
  perform pg_notify('publish_operation:all', json_build_object(
    'event', 'changed',
    'id', v_op.publish_id,
    'variantOps', v_op.tree <> 'collection' and v_op.operation in ('publish_content', 'unpublish'),
    'collection', case when v_op.tree = 'collection' then v_op.payload->>'collection' end
  )::text);
  return null;
end;
$$;

comment on function app_private.tg__graphql_publish_operation() is 'Announces changed operations once per publish and transaction; `variantOps` is true when a variant''s `publish_content` or `unpublish` op changed, `collection` names the collection of a changed item op. Content syncs re-upserting a pending variant op stay silent; every collection item save announces itself.';
