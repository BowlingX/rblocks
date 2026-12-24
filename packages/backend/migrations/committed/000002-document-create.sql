--! Previous: sha1:c15e45bc70470a829e9ea7234a7c363893b4bbbf
--! Hash: sha1:32b05db7ab0ac7240d4939ea7aa288ef21f81288
--! Message: document-create

--! split: 1-current.sql
drop function if exists app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid);
drop function if exists app_public.create_template_with_document(uuid, bytea, text, text, text, uuid);

--! Included functions/document-create.sql
create or replace function app_public.create_document_with_content(
  p_row_id uuid,
  p_data bytea
) returns app_public.document_variant as $$
declare
  v_doc app_public.document;
  v_variant app_public.document_variant;
begin
  perform app_private.assert_content_write();

  insert into app_public.document (id) values (p_row_id)
  on conflict (id) do nothing
  returning * into v_doc;

  if v_doc.id is null then
    select * into v_doc from app_public.document where id = p_row_id;
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, data, order_index)
  values (v_doc.id, v_doc.id, 'Default', p_data, 'a0')
  on conflict (id) do nothing
  returning * into v_variant;

  if v_variant.id is null then
    select * into v_variant from app_public.document_variant where id = v_doc.id;
  end if;

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_with_content(uuid, bytea) is 'Creates a document and its baseline variant in one call. The baseline variant deliberately shares the document''s id, so a collaboration room keyed by that id resolves to it; later variants do not.';

grant execute on function app_public.create_document_with_content(uuid, bytea) to ":DB_ROLE_USER";

create or replace function app_private.baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where document_id = p_document_id
  order by order_index, id
  limit 1;
$$;

grant execute on function app_private.baseline_variant_id(uuid) to ":DB_ROLE_USER";

create or replace function app_private.synced_baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id)
    and current_content is not null;
$$;

create or replace function app_public.create_document_from_template(
  p_row_id uuid,
  p_template_id uuid
) returns app_public.create_from_template_result as $$
declare
  v_baseline uuid;
  v_data bytea;
  v_type text;
  v_result app_public.create_from_template_result;
begin
  perform app_private.assert_content_write();

  select dv.id, dv.data, dv.current_metadata->>'type'
    into v_baseline, v_data, v_type
  from app_public.document_variant dv
  where dv.id = app_private.baseline_variant_id(p_template_id);

  if v_data is null then
    raise exception 'Template % not found', p_template_id using errcode = 'no_data_found';
  end if;

  perform app_public.create_document_with_content(p_row_id, v_data);
  update app_public.document_variant d
  set current_content = t.current_content, current_metadata = t.current_metadata
  from app_public.document_variant t
  where d.id = p_row_id and t.id = v_baseline and d.current_content is null;
  perform app_private.copy_draft_refs(v_baseline, p_row_id);

  v_result.document_id := p_row_id;
  v_result.type := v_type;
  return v_result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_from_template(uuid, uuid) is 'Creates a document by copying the baseline content and draft meta of an existing template, returning the new document id and the template''s page type.';

grant execute on function app_public.create_document_from_template(uuid, uuid) to ":DB_ROLE_USER";

create or replace function app_private.template_seed(p_template_id uuid) returns bytea as $$
declare
  v_data bytea;
begin
  perform app_private.assert_content_write();
  select dv.data into v_data
  from app_public.template_tree t
  join app_public.document_variant dv on dv.id = app_private.baseline_variant_id(t.document_id)
  where t.document_id = p_template_id;
  return v_data;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;

comment on function app_private.template_seed(uuid) is 'The baseline draft of the template with this document id, null when there is none. Requires `content_write`.';

grant execute on function app_private.template_seed(uuid) to ":DB_ROLE_USER";

create or replace function app_private.create_document_node(
  p_tree app_public.tree_kind,
  p_document_id uuid,
  p_parent_id uuid,
  p_slug text,
  p_name text,
  p_order_index text,
  p_data bytea,
  p_content jsonb,
  p_metadata jsonb,
  p_content_hash text,
  p_ref_kinds app_public.reference_kind[],
  p_ref_ids uuid[]
) returns uuid as $$
declare
  v_node_id uuid;
begin
  perform app_private.assert_content_write();

  insert into app_public.document (id) values (p_document_id);
  insert into app_public.document_variant
    (id, document_id, display_name, data, current_content, current_metadata, order_index)
  values (p_document_id, p_document_id, 'Default', p_data, p_content, p_metadata, 'a0');

  if p_tree = 'document' then
    v_node_id := app_private.add_document_node_impl(
      p_parent_id, p_slug, 'document', p_document_id, p_order_index, p_name, p_metadata ->> 'type'
    );
  else
    v_node_id := app_private.add_tree_node_impl(
      format('app_public.%I', p_tree || '_tree'), p_parent_id, p_slug, p_document_id, p_order_index, p_tree::text, p_name
    );
  end if;

  perform app_private.write_variant_refs(p_document_id, p_ref_kinds, p_ref_ids);

  -- After the tree insert so the content_hash change queues publish_content for the new node.
  update app_public.document_variant set content_hash = p_content_hash where id = p_document_id;

  return v_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.create_document_node(app_public.tree_kind, uuid, uuid, text, text, text, bytea, jsonb, jsonb, text, app_public.reference_kind[], uuid[]) is 'Creates a page, symbol or template with its serialized first draft and returns the id of its tree node. A page takes its type from the draft meta. Requires `content_write`.';

grant execute on function app_private.create_document_node(app_public.tree_kind, uuid, uuid, text, text, text, bytea, jsonb, jsonb, text, app_public.reference_kind[], uuid[]) to ":DB_ROLE_USER";
--! EndIncluded functions/document-create.sql
--! Included functions/document-tree.sql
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
--! EndIncluded functions/document-tree.sql
--! Included functions/symbol-tree.sql
create or replace function app_public.add_symbol_node(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.symbol_tree_node_type default 'folder',
  p_document_id uuid default null,
  p_order_index text default null,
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
  p_order_index text default null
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
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_symbol_with_document(uuid, bytea, text, text, uuid, text) is 'Creates a symbol from existing content, such as a node taken out of a page, with its document and tree node in one transaction; `createSymbol` creates an empty one. `pOrderIndex` is the fractional sibling key; null places the symbol after the last child of its parent.';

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
$$ language plpgsql volatile strict security definer set search_path = pg_catalog, public;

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


create or replace function app_public.symbol_children(
  p_parent_id uuid default null
) returns setof app_public.symbol_tree
stable parallel safe rows 10
begin atomic
  select * from app_public.symbol_tree dt
  where (p_parent_id is null and dt.parent_id is null)
     or dt.parent_id = p_parent_id
  order by dt.order_index, dt.id;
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
    order by dt.sort_path, dt.id;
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
--! EndIncluded functions/symbol-tree.sql
--! Included functions/template-tree.sql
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
--! EndIncluded functions/template-tree.sql

drop function if exists app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid);
drop type if exists app_public.tree_slug_check;
drop type if exists app_public.tree_slug_problem;

create type app_public.tree_slug_problem as enum (
  'INVALID_SLUG', 'SLUG_CONFLICT', 'HOMEPAGE_NESTING', 'HOMEPAGE_TAKEN', 'TREE_PARENT_MISSING'
);

comment on type app_public.tree_slug_problem is 'Why a slug cannot be used: the error code creating or renaming the node would answer with.';

create type app_public.tree_slug_check as (
  slug_path text,
  problem app_public.tree_slug_problem,
  holder_id uuid,
  holder_name text
);

comment on type app_public.tree_slug_check is 'The answer to a slug check.';
comment on column app_public.tree_slug_check.slug_path is 'The full path the node would get, an empty string for the homepage. Null for a missing parent and a nested homepage.';
comment on column app_public.tree_slug_check.problem is 'Null when the slug is free.';
comment on column app_public.tree_slug_check.holder_id is 'The node that holds the path already; null unless the problem is `SLUG_CONFLICT` or `HOMEPAGE_TAKEN`.';

--! Included functions/tree-slug-check.sql
create or replace function app_public.check_tree_slug(
  p_tree app_public.tree_kind,
  p_slug text,
  p_parent_id uuid default null,
  p_node_id uuid default null
) returns app_public.tree_slug_check as $$
declare
  v_table text := format('app_public.%I', p_tree || '_tree');
  v_slug text := coalesce(p_slug, '');
  v_parent_id uuid := p_parent_id;
  v_parent_path text;
  v_found int := 1;
  v_result app_public.tree_slug_check;
begin
  if p_node_id is not null then
    execute format('select parent_id from %s where id = $1', v_table) into v_parent_id using p_node_id;
    get diagnostics v_found = row_count;
    if v_found = 0 then return null; end if;
  end if;

  if v_parent_id is not null then
    execute format('select slug_path from %s where id = $1', v_table) into v_parent_path using v_parent_id;
    get diagnostics v_found = row_count;
  end if;
  if v_found = 0 then
    v_result.problem := 'TREE_PARENT_MISSING';
    return v_result;
  end if;

  if p_tree = 'document' then
    if v_parent_path = '' or (v_slug = '' and (
      v_parent_id is not null
      or exists (select 1 from app_public.document_tree where parent_id = p_node_id)
    )) then
      v_result.problem := 'HOMEPAGE_NESTING';
      return v_result;
    end if;
    v_result.slug_path := app_private.compose_document_slug_path(v_parent_id, v_slug, 'document');
  else
    v_result.slug_path := concat_ws('/', nullif(v_parent_path, ''), v_slug);
  end if;

  if v_slug !~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$' and not (p_tree = 'document' and v_slug = '') then
    v_result.problem := 'INVALID_SLUG';
    return v_result;
  end if;

  execute format('select id, name from %s where slug_path = $1 and id is distinct from $2', v_table)
    into v_result.holder_id, v_result.holder_name using v_result.slug_path, p_node_id;
  if v_result.holder_id is not null then
    v_result.problem := case when v_result.slug_path = '' then 'HOMEPAGE_TAKEN' else 'SLUG_CONFLICT' end;
  end if;
  return v_result;
end;
$$ language plpgsql stable;

comment on function app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid) is 'Whether a slug is free for a new node under `pParentId`, null being the root, or for a rename of the node `pNodeId`, which keeps its own parent. Null when that node is gone. Sees the nodes the caller may read; creating and renaming check again.';

grant execute on function app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid) to ":DB_ROLE_USER";
--! EndIncluded functions/tree-slug-check.sql
