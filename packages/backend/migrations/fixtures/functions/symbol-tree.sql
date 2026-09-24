create or replace function app_public.add_symbol_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.symbol_tree_node_type default 'folder',
  p_document_id uuid default null,
  p_order_index text default 'a0',
  p_name text default ''
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.add_tree_node_impl(
    'app_public.symbol_tree', p_parent_id, p_slug, p_document_id, p_order_index, p_node_type::text, p_name
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_symbol_node(uuid, text, app_public.symbol_tree_node_type, uuid, text, text) is 'Creates a new symbol tree node (folder or symbol) under the given parent. A folder without `pSlug` takes one derived from `pName`.';

grant execute on function app_public.add_symbol_node(uuid, text, app_public.symbol_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";


create or replace function app_public.create_symbol_with_document(
  p_symbol_id uuid,
  p_data bytea,
  p_name text,
  p_slug text,
  p_parent_id uuid default null,
  p_order_index text default 'a0'
) returns app_public.symbol_tree as $$
declare
  v_node app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  perform app_public.create_document_with_content(p_symbol_id, p_data);
  v_node := app_public.add_symbol_node(
    p_parent_id, p_slug, 'symbol', p_symbol_id, p_order_index, p_name
  );
  return v_node;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.create_symbol_with_document(uuid, bytea, text, text, uuid, text) is 'Creates a document, baseline variant, and symbol tree node atomically. `pOrderIndex` is the fractional sibling key; compute it from the target parent''s existing children, since the `a0` default collides with every other symbol created without one.';

grant execute on function app_public.create_symbol_with_document(uuid, bytea, text, text, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.move_symbol_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.symbol_tree', p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_symbol_node(uuid, uuid, text) is 'Moves a symbol tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_symbol_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_symbol_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.symbol_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_symbol_node(uuid, text) is 'Updates the order index of a symbol tree node to change its position among siblings.';

grant execute on function app_public.reorder_symbol_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_symbol_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.symbol_tree', p_node_id, p_new_slug
  );
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_symbol_node_slug(uuid, text) is 'Renames the slug of a symbol tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_symbol_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_symbol_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.symbol_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.symbol_tree;
begin
  perform app_private.assert_content_write();

  update app_public.symbol_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.symbol_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer;

comment on function app_public.rename_symbol_node_name(uuid, text) is 'Updates the display name of a symbol tree node (folder or symbol) without affecting its slug.';

grant execute on function app_public.rename_symbol_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_symbol_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.symbol_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_symbol_node(uuid, text, text, text) is 'Updates the name, slug and icon of a symbol tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_symbol_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_symbol_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.symbol_tree as $$
declare
  result_id uuid;
  result app_public.symbol_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.symbol_tree', p_node_id, p_order_index);
  select * into result from app_public.symbol_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_symbol_node(uuid, text) is 'Copies a symbol and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_symbol_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_symbol_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.symbol_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_symbol_node(uuid) is 'Deletes a symbol tree node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_symbol_node(uuid) to ":DB_ROLE_USER";


create or replace function app_private.enqueue_symbol_ref_cleanup()
returns trigger security definer language plpgsql as $$
begin
  -- Folder rows have no document; only orphaned symbol documents need cleanup.
  if OLD.document_id is null then
    return OLD;
  end if;
  -- System / cascade sessions have no actor for the direct connection: skip.
  if app_public.current_user_id() is null then
    return OLD;
  end if;
  -- Runs after `_500_mark_document_orphan`; only act once the document is
  -- actually orphaned (not still referenced by another tree node).
  if not exists (
    select 1 from app_public.document
    where id = OLD.document_id and deleted_at is not null
  ) then
    return OLD;
  end if;

  perform graphile_worker.add_job(
    'cleanupSymbolReferences',
    json_build_object(
      'symbolId', OLD.document_id,
      'actor', app_private.current_actor_json()
    ),
    job_key := 'cleanup-symbol-refs:' || OLD.document_id,
    job_key_mode := 'replace'
  );

  return OLD;
end;
$$;

comment on function app_private.enqueue_symbol_ref_cleanup() is 'After a symbol tree node is deleted and its document orphaned, enqueues a worker job to strip the symbol''s references out of every embedding draft.';


create or replace function app_public.symbol_children(
  p_parent_id uuid default null
) returns setof app_public.symbol_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.symbol_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index;
end;

comment on function app_public.symbol_children(uuid) is 'Returns the direct children of a symbol tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.symbol_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_symbol_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.symbol_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.symbol_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.symbol_tree dt
    where
      case
        when root_path is null then true
        else dt.path <@ root_path
      end
      and case
        when p_max_depth is null then true
        when root_path is null then nlevel(dt.path) <= p_max_depth
        else nlevel(dt.path) - root_depth <= p_max_depth
      end
    order by dt.sort_path;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_symbol_subtree(uuid, int) is 'Returns all symbol tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_symbol_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_symbol_path(
  p_url_path text
) returns app_public.symbol_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.symbol_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_symbol_path(text) is 'Resolves a slash-separated path (e.g. `/navigation/header`) to a symbol tree node. Leading and trailing slashes are stripped.';

grant execute on function app_public.resolve_symbol_path(text) to ":DB_ROLE_USER";


create or replace function app_public.symbol_tree_default_variant(
  p_row app_public.symbol_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.symbol_tree_default_variant(app_public.symbol_tree) is 'The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows.';

grant execute on function app_public.symbol_tree_default_variant(app_public.symbol_tree) to ":DB_ROLE_USER";


create or replace function app_public.symbol_tree_active_variant(
  p_row      app_public.symbol_tree,
  at         timestamptz default now(),
  variant_id uuid default null
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_active_or_draft_variant(p_row.document_id, at, variant_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.symbol_tree_active_variant(app_public.symbol_tree, timestamptz, uuid) is 'The variant for this symbol at a given moment. With `variantId`, returns that variant if it belongs to the symbol, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches.';

grant execute on function app_public.symbol_tree_active_variant(app_public.symbol_tree, timestamptz, uuid) to ":DB_ROLE_USER";
