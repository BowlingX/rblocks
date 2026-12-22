create or replace function app_public.add_template_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.template_tree_node_type default 'folder',
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default ''
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.add_tree_node_impl(
    'app_public.template_tree', p_parent_id, p_slug, p_document_id, p_order_index, p_node_type::text, p_name
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.add_template_node(uuid, text, app_public.template_tree_node_type, uuid, text, text) is 'Creates a new template tree node (folder or template) under the given parent. A folder without `pSlug` takes one derived from `pName`.';

grant execute on function app_public.add_template_node(uuid, text, app_public.template_tree_node_type, uuid, text, text) to ":DB_ROLE_USER";

create or replace function app_public.create_template_with_document(
  p_document_id uuid,
  p_data bytea,
  p_slug text,
  p_name text,
  p_order_index text,
  p_parent_id uuid default null
) returns app_public.template_tree as $$
begin
  perform app_public.create_document_with_content(p_document_id, p_data);
  return app_public.add_template_node(
    p_parent_id, p_slug, 'template', p_document_id, p_order_index, p_name
  );
end;
$$ language plpgsql volatile;

comment on function app_public.create_template_with_document(uuid, bytea, text, text, text, uuid) is 'Creates a template document, its baseline variant and its template tree node in one transaction, so a failed insert (such as a slug conflict) leaves nothing behind.';

grant execute on function app_public.create_template_with_document(uuid, bytea, text, text, text, uuid) to ":DB_ROLE_USER";


create or replace function app_public.move_template_node(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.move_tree_node_impl(
    'app_public.template_tree', p_node_id, p_new_parent_id, p_new_order_index
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.move_template_node(uuid, uuid, text) is 'Moves a template tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle.';

grant execute on function app_public.move_template_node(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.reorder_template_node(
  p_node_id uuid,
  p_new_order_index text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.reorder_tree_node_impl(
    'app_public.template_tree', p_node_id, p_new_order_index
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.reorder_template_node(uuid, text) is 'Updates the order index of a template tree node to change its position among siblings.';

grant execute on function app_public.reorder_template_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_template_node_slug(
  p_node_id uuid,
  p_new_slug text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.rename_tree_node_slug_impl(
    'app_public.template_tree', p_node_id, p_new_slug
  );
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.rename_template_node_slug(uuid, text) is 'Renames the slug of a template tree node. Updates the `slugPath` for the node and all its descendants.';

grant execute on function app_public.rename_template_node_slug(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.rename_template_node_name(
  p_node_id uuid,
  p_new_name text
) returns app_public.template_tree as $$
declare
  user_id text := current_setting('jwt.claims.user_id', true);
  result app_public.template_tree;
begin
  perform app_private.assert_content_write();

  update app_public.template_tree
  set name = p_new_name, updated_by = user_id, updated_at = now()
  where id = p_node_id;

  select * into result from app_public.template_tree where id = p_node_id;
  return result;
end;
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

comment on function app_public.rename_template_node_name(uuid, text) is 'Updates the display name of a template tree node (folder or template) without affecting its slug.';

grant execute on function app_public.rename_template_node_name(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.update_template_node(
  p_node_id uuid,
  p_name text default null,
  p_slug text default null,
  p_icon text default null
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.update_tree_node_impl('app_public.template_tree', p_node_id, p_name, p_slug, p_icon);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile;

comment on function app_public.update_template_node(uuid, text, text, text) is 'Updates the name, slug and icon of a template tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon.';

grant execute on function app_public.update_template_node(uuid, text, text, text) to ":DB_ROLE_USER";


create or replace function app_public.duplicate_template_node(
  p_node_id uuid,
  p_order_index text
) returns app_public.template_tree as $$
declare
  result_id uuid;
  result app_public.template_tree;
begin
  result_id := app_private.duplicate_tree_node_impl('app_public.template_tree', p_node_id, p_order_index);
  select * into result from app_public.template_tree where id = result_id;
  return result;
end;
$$ language plpgsql volatile strict;

comment on function app_public.duplicate_template_node(uuid, text) is 'Copies a template and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated.';

grant execute on function app_public.duplicate_template_node(uuid, text) to ":DB_ROLE_USER";


create or replace function app_public.delete_template_node(
  p_node_id uuid
) returns uuid as $$
  select app_private.delete_tree_node_impl('app_public.template_tree', p_node_id)
$$ language sql volatile strict;

comment on function app_public.delete_template_node(uuid) is 'Deletes a template tree node. All descendant nodes are removed via cascade.';

grant execute on function app_public.delete_template_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.template_children(
  p_parent_id uuid default null
) returns setof app_public.template_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.template_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
end;

comment on function app_public.template_children(uuid) is 'Returns the direct children of a template tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes.';

grant execute on function app_public.template_children(uuid) to ":DB_ROLE_USER";


create or replace function app_public.fetch_template_subtree(
  p_root_id uuid default null,
  p_max_depth int default null
) returns setof app_public.template_tree as $$
declare
  root_path ltree;
  root_depth int;
begin
  if p_root_id is not null then
    select path, nlevel(path) into root_path, root_depth
    from app_public.template_tree where id = p_root_id;
  end if;

  return query
    select dt.* from app_public.template_tree dt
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

comment on function app_public.fetch_template_subtree(uuid, int) is 'Returns all template tree nodes in a subtree as a flat list, ordered for depth-first traversal.';

grant execute on function app_public.fetch_template_subtree(uuid, int) to ":DB_ROLE_USER";


create or replace function app_public.resolve_template_path(
  p_url_path text
) returns app_public.template_tree
stable parallel safe strict
begin atomic
  select dt.*
  from app_public.template_tree dt
  where dt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_template_path(text) is 'Resolves a slash-separated path (e.g. `navigation/header`) to a template tree node.';

grant execute on function app_public.resolve_template_path(text) to ":DB_ROLE_USER";


create or replace function app_public.template_tree_default_variant(
  p_row app_public.template_tree
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_default_variant(p_row.document_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.template_tree_default_variant(app_public.template_tree) is 'The baseline variant holding this template''s content. Null for folder rows.';

grant execute on function app_public.template_tree_default_variant(app_public.template_tree) to ":DB_ROLE_USER";
