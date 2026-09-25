-- Two fields (not a union): PostGraphile auto-types the polymorphism
-- downstream (DocumentTree → DocumentFolder|PageNode, SymbolTree →
-- SymbolFolder|Symbol), so a union would gain nothing.
create or replace function app_public.publish_operation_document_source(
  op app_public.publish_operation
) returns app_public.document_tree
language sql stable as $$
  select t.* from app_public.document_tree t
  where op.tree = 'document'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_symbol_source(
  op app_public.publish_operation
) returns app_public.symbol_tree
language sql stable as $$
  select t.* from app_public.symbol_tree t
  where op.tree = 'symbol'
    and (
      (op.operation in ('publish_content', 'unpublish') and t.document_id = (
        select v.document_id from app_public.document_variant v
        where v.id = op.target_id
      ))
      or (op.operation not in ('publish_content', 'unpublish') and t.id = op.target_id)
    )
  limit 1
$$;

create or replace function app_public.publish_operation_variant(
  op app_public.publish_operation
) returns app_public.document_variant
language sql stable as $$
  select v.* from app_public.document_variant v
  where op.operation in ('publish_content', 'unpublish') and v.id = op.target_id
  limit 1
$$;

grant execute on function app_public.publish_operation_document_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_symbol_source(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_variant(app_public.publish_operation) to ":DB_ROLE_USER";

create or replace function app_public.publish_operation_affected_slug_paths(
  op app_public.publish_operation
) returns text[]
language sql stable security definer as $$
  select array_agg(dt.slug_path)
  from app_public.document_tree dt
  where op.tree = 'document'
    and op.operation in ('publish_content', 'unpublish')
    and dt.slug_path is not null
    and dt.document_id = (
      select v.document_id from app_public.document_variant v where v.id = op.target_id
    )
$$;

comment on function app_public.publish_operation_affected_slug_paths(app_public.publish_operation) is 'Page slug paths this operation touches. Null for non-page operations.';

create or replace function app_public.publish_operation_affected_symbol_id(
  op app_public.publish_operation
) returns uuid
language sql stable security definer as $$
  select v.document_id
  from app_public.document_variant v
  where op.tree = 'symbol'
    and op.operation in ('publish_content', 'unpublish')
    and v.id = op.target_id
$$;

comment on function app_public.publish_operation_affected_symbol_id(app_public.publish_operation) is 'Symbol document id this operation touches. Null for non-symbol operations.';

grant execute on function app_public.publish_operation_affected_slug_paths(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_affected_symbol_id(app_public.publish_operation) to ":DB_ROLE_USER";

create or replace function app_public.publish_operation_previous_slug_path(
  op app_public.publish_operation
) returns text
language plpgsql stable security definer as $$
declare
  v_parent_id uuid;
  v_slug      text;
  v_prefix    text;
  v_state     jsonb;
begin
  if op.operation = 'delete' then
    if op.deleted_subtree_snapshot is not null then
      return op.deleted_subtree_snapshot->0->'tree_row'->>'slug_path';
    end if;
    -- Snapshot is null when the page was never published; expected_prior_state
    -- still has slug + parent_id from the trigger.
    v_state := op.expected_prior_state;
    if v_state is null then return null; end if;
    if v_state->>'node_type' <> 'document' then return null; end if;
    v_slug := v_state->>'slug';
    if v_slug is null then return null; end if;
    v_parent_id := nullif(v_state->>'parent_id', '')::uuid;
    v_prefix := app_private.compose_published_slug_prefix(v_parent_id);
    if v_prefix = '' then return v_slug; end if;
    return v_prefix || '/' || v_slug;
  end if;

  if op.operation in ('move', 'rename_slug', 'update_metadata') then
    if op.before_tree_state is null then return null; end if;
    v_slug := op.before_tree_state->>'slug';
    if v_slug is null then return null; end if;
    v_parent_id := nullif(op.before_tree_state->>'parent_id', '')::uuid;
    v_prefix := app_private.compose_published_slug_prefix(v_parent_id);
    if v_prefix = '' then return v_slug; end if;
    return v_prefix || '/' || v_slug;
  end if;

  return null;
end;
$$;

comment on function app_public.publish_operation_previous_slug_path(app_public.publish_operation) is 'Slug path the row had before this operation. Null for operations that don''t change a URL (add, publish_content, unpublish, symbol-tree ops).';

create or replace function app_public.publish_operation_deleted_node(
  op app_public.publish_operation
) returns app_public.published_tree
language plpgsql stable security definer as $$
declare
  v_tree_row jsonb;
  v_state    jsonb;
  v_parent   uuid;
  v_slug     text;
begin
  if op.operation <> 'delete' then return null; end if;

  if op.deleted_subtree_snapshot is not null then
    v_tree_row := op.deleted_subtree_snapshot->0->'tree_row';
    if v_tree_row is not null then
      return jsonb_populate_record(null::app_public.published_tree, v_tree_row);
    end if;
  end if;

  -- Fall back to expected_prior_state for never-published deletes.
  v_state := op.expected_prior_state;
  if v_state is null then return null; end if;

  v_parent := nullif(v_state->>'parent_id', '')::uuid;
  v_slug   := v_state->>'slug';

  return jsonb_populate_record(null::app_public.published_tree, jsonb_build_object(
    'id',          op.target_id,
    'parent_id',   v_parent,
    'document_id', nullif(v_state->>'document_id', '')::uuid,
    'path',        replace(op.target_id::text, '-', '_'),
    'slug',        v_slug,
    'slug_path',   case
      when v_state->>'node_type' <> 'document' or v_slug is null then null
      when v_state ? 'slug_path' then v_state->>'slug_path'
      when app_private.compose_published_slug_prefix(v_parent) = '' then v_slug
      else app_private.compose_published_slug_prefix(v_parent) || '/' || v_slug
    end,
    'name',        coalesce(v_state->>'name', ''),
    'type',        null,
    'node_type',   case
      when v_state->>'node_type' = 'folder' then 'folder'
      else 'document'
    end
  ));
end;
$$;

comment on function app_public.publish_operation_deleted_node(app_public.publish_operation) is 'Root of the deleted subtree, carrying its displayed name, slug, and slug path.';

grant execute on function app_public.publish_operation_previous_slug_path(app_public.publish_operation) to ":DB_ROLE_USER";
grant execute on function app_public.publish_operation_deleted_node(app_public.publish_operation) to ":DB_ROLE_USER";
