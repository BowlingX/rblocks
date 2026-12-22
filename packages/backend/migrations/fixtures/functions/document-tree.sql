create or replace function app_public.add_tree_node(
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default '',
  p_type text default null,
  p_node_type app_public.document_tree_node_type default 'document'
) returns app_public.document_tree as $$
declare
  new_id uuid;
  result app_public.document_tree;
begin
  new_id := app_private.add_document_node_impl(
    p_parent_id, p_slug, p_node_type, p_document_id, p_order_index, p_name, p_type
  );
  select * into result from app_public.document_tree where id = new_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_tree_node(uuid, text, uuid, text, text, text, app_public.document_tree_node_type) is 'Creates a new tree node under the given parent. Pass `null` as parent to create a root-level node. `pNodeType` must be `document` (default) or `folder`. Folders are URL-transparent and do not contribute to descendant `slugPath`s.';

grant execute on function app_public.add_tree_node(uuid, text, uuid, text, text, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";

create or replace function app_public.create_page_with_document(
  p_document_id uuid,
  p_slug text,
  p_name text,
  p_order_index text,
  p_parent_id uuid default null,
  p_data bytea default null,
  p_type text default null,
  p_template_id uuid default null
) returns app_public.document_tree as $$
declare
  v_type text := p_type;
begin
  if p_template_id is not null then
    v_type := (app_public.create_document_from_template(p_document_id, p_template_id)).type;
  elsif p_data is null then
    raise exception 'pData is required without pTemplateId' using errcode = 'null_value_not_allowed';
  else
    perform app_public.create_document_with_content(p_document_id, p_data);
  end if;
  return app_public.add_tree_node(
    p_parent_id, p_slug, p_document_id, p_order_index, p_name, v_type
  );
end;
$$ language plpgsql volatile;

comment on function app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid) is 'Creates a page document, its baseline variant and its tree node in one transaction, so a failed insert (such as a slug conflict) leaves nothing behind. Seeds from `pTemplateId` when given, taking the template''s page type; otherwise from `pData` with `pType`.';

grant execute on function app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid) to ":DB_ROLE_USER";


create or replace function app_public.move_tree_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.move_document_node_impl(
    p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_tree_node(uuid, uuid, text) is 'Moves a page node to a new parent (or to root level if `null`). Updates `path`, `sortPath`, and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_tree_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_tree_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.document_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_tree_node(uuid, text) is 'Updates the order index of a page node to change its position among siblings.';

grant execute on function app_public.reorder_tree_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_tree_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.rename_document_node_slug_impl(p_node_id, p_new_slug);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_tree_node_slug(uuid, text) is 'Renames the slug of a page node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_tree_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_tree_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.document_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.document_tree;
begin
  perform app_private.assert_content_write();

  update app_public.document_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.document_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_tree_node_name(uuid, text) is 'Updates the display name of a tree node (folder or document) without affecting its slug.';

grant execute on function app_public.rename_tree_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_tree_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.document_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_tree_node(uuid, text, text, text) is 'Updates the name, slug and icon of a page tree node in one step. A null `pName` or `pSlug` keeps the current value; folders never take a slug. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_tree_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_tree_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.document_tree as $$
declare
  result_id uuid;
  result app_public.document_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.document_tree', p_node_id, p_order_index);
  select * into result from app_public.document_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_tree_node(uuid, text) is 'Copies a page and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_tree_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_tree_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.document_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_tree_node(uuid) is 'Deletes a page node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_tree_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.tree_children(
  p_parent_id uuid default null
) returns setof app_public.document_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.document_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.tree_children(uuid) is 'Returns the direct children of a page node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.tree_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.document_link_targets(
  p_ids uuid[]
) returns setof app_public.document_tree
stable strict parallel safe rows 10
language plpgsql as $$
begin
  if coalesce(array_length(p_ids, 1), 0) > 100 then
    raise exception 'document_link_targets takes at most 100 ids, got %',
      array_length(p_ids, 1)
      using errcode = 'BL004';
  end if;
  return query
    select dt.*
    from app_public.document_tree dt
    where dt.id = any(p_ids) and dt.node_type = 'document';
end;
$$;

comment on function app_public.document_link_targets(uuid[]) is 'Resolves page row ids to the tree rows a stored link points at, in one round trip. Folder, unknown and unreadable rows are absent, so the result may be shorter than the input; map results back by `rowId`. Rejects more than 100 ids.';

grant execute on function app_public.document_link_targets(uuid[]) to ":DB_ROLE_USER";


create or replace function app_public.fetch_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.document_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.document_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.document_tree dt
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
    order by dt.sort_path, dt.id;
end;
$$ language plpgsql stable parallel safe rows 100;

comment on function app_public.fetch_subtree(uuid, int) is 'Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `pMaxDepth` to limit traversal depth.';

grant execute on function app_public.fetch_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_tree_path(
  p_url_path text
) returns app_public.document_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.document_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_tree_path(text) is 'Resolves a URL path (e.g. `/products/widgets`) to a page node. Leading and trailing slashes are stripped; the remainder matches `slugPath` verbatim (URL-form text).';

grant execute on function app_public.resolve_tree_path(text) to ":DB_ROLE_USER";


create or replace function app_public.document_tree_default_variant(
  p_row app_public.document_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.document_tree_default_variant(app_public.document_tree) is 'The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows.';

grant execute on function app_public.document_tree_default_variant(app_public.document_tree) to ":DB_ROLE_USER";


