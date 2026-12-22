create or replace function app_private.compose_document_slug_prefix(
  p_parent_id uuid
) returns text as $$
declare
  prefix text;
begin
  if p_parent_id is null then
    return '';
  end if;

  with recursive anc as (
    select id, parent_id, slug, node_type, 1 as depth
    from app_public.document_tree
    where id = p_parent_id
    union all
    select p.id, p.parent_id, p.slug, p.node_type, anc.depth + 1
    from app_public.document_tree p
    inner join anc on p.id = anc.parent_id
  )
  select coalesce(
    string_agg(slug, '/' order by depth desc)
      filter (where node_type = 'document'),
    ''
  )
  into prefix
  from anc;

  return prefix;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_document_slug_prefix(uuid) to ":DB_ROLE_USER";


create or replace function app_private.compose_document_slug_path(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type
) returns text as $$
declare
  prefix text;
begin
  if p_node_type = 'folder' then
    return null;
  end if;

  prefix := app_private.compose_document_slug_prefix(p_parent_id);

  if prefix = '' then
    return p_slug;
  end if;

  return prefix || '/' || p_slug;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_document_slug_path(uuid, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";


create or replace function app_private.add_document_node_impl(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type default 'document',
  p_document_id uuid default null,
  p_order_index text default null,
  p_name text default '',
  p_type text default null,
  p_icon text default null
) returns uuid as $$
begin
  return app_private.add_document_node_with_id_impl(
    uuidv7(), p_parent_id, p_slug, p_node_type, p_document_id, p_order_index, p_name, p_type, p_icon
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_document_node_impl(uuid, text, app_public.document_tree_node_type, uuid, text, text, text, text) to ":DB_ROLE_USER";


create or replace function app_private.add_document_node_with_id_impl(
  p_id uuid,
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type,
  p_document_id uuid,
  p_order_index text,
  p_name text,
  p_type text,
  p_icon text default null
) returns uuid as $$
declare
  id_label text := replace(p_id::text, '-', '_');
  parent_path ltree;
  parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree', p_shared => true);
  p_order_index := app_private.place_tree_order_key('app_public.document_tree', p_parent_id, p_order_index);
  if p_parent_id is not null then
    select path, sort_path
    into parent_path, parent_sort_path
    from app_public.document_tree where id = p_parent_id;
    if not found then
      raise exception 'Parent node % does not exist', p_parent_id using errcode = 'BL026';
    end if;

    new_path := parent_path || id_label::ltree;
    new_sort_path := parent_sort_path || '/' || p_order_index;
  else
    new_path := id_label::ltree;
    new_sort_path := p_order_index;
  end if;

  new_slug_path := app_private.compose_document_slug_path(p_parent_id, p_slug, p_node_type);

  insert into app_public.document_tree
    (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type, icon, created_by, updated_by)
  values
    (p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_name, p_type, p_node_type, p_icon, user_id, user_id)
  on conflict (id) do nothing;

  return p_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_document_node_with_id_impl(uuid, uuid, text, app_public.document_tree_node_type, uuid, text, text, text, text) to ":DB_ROLE_USER";


create or replace function app_private.move_document_node_impl(
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns uuid as $$
declare
  old_path ltree;
  new_parent_path ltree;
  new_parent_sort_path text collate "C";
  new_parent_prefix text;
  new_path ltree;
  new_sort_path text collate "C";
  final_order_index text collate "C";
  id_label text := replace(p_node_id::text, '-', '_');
  user_id text := current_setting('jwt.claims.user_id', true);
  is_descendant boolean;
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree');
  select path, order_index
  into strict old_path, final_order_index
  from app_public.document_tree where id = p_node_id;

  final_order_index := app_private.place_tree_order_key(
    'app_public.document_tree', p_new_parent_id, coalesce(p_new_order_index, final_order_index), p_node_id
  );

  if p_new_parent_id is not null then
    select exists(
      select 1 from app_public.document_tree
      where id = p_new_parent_id and path <@ old_path
    ) into is_descendant;

    if is_descendant then
      raise exception 'Cannot move node into its own subtree';
    end if;

    select path, sort_path
    into new_parent_path, new_parent_sort_path
    from app_public.document_tree where id = p_new_parent_id;
    if not found then
      raise exception 'Parent node % does not exist', p_new_parent_id using errcode = 'BL026';
    end if;

    new_path := new_parent_path || id_label::ltree;
    new_sort_path := new_parent_sort_path || '/' || final_order_index;
  else
    new_path := id_label::ltree;
    new_sort_path := final_order_index;
  end if;

  new_parent_prefix := app_private.compose_document_slug_prefix(p_new_parent_id);

  with recursive subtree as (
    select
      dt.id,
      dt.node_type,
      new_path as np,
      new_sort_path as nsp,
      case
        when dt.node_type = 'folder' then new_parent_prefix
        when new_parent_prefix = '' then dt.slug
        else new_parent_prefix || '/' || dt.slug
      end as accum
    from app_public.document_tree dt
    where dt.id = p_node_id

    union all

    select
      c.id,
      c.node_type,
      s.np || replace(c.id::text, '-', '_')::ltree,
      s.nsp || '/' || c.order_index,
      case
        when c.node_type = 'folder' then s.accum
        when s.accum = '' then c.slug
        else s.accum || '/' || c.slug
      end
    from app_public.document_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.document_tree dt
  set parent_id = case when dt.id = p_node_id then p_new_parent_id else dt.parent_id end,
      order_index = case when dt.id = p_node_id then final_order_index else dt.order_index end,
      path = s.np,
      sort_path = s.nsp,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_by = user_id,
      updated_at = now()
  from subtree s
  where dt.id = s.id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.move_document_node_impl(uuid, uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.rename_document_node_slug_impl(
  p_node_id uuid,
  p_new_slug text
) returns uuid as $$
declare
  node_parent_id uuid;
  node_node_type text;
  parent_prefix text;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree('app_public.document_tree');
  select parent_id, node_type
  into strict node_parent_id, node_node_type
  from app_public.document_tree where id = p_node_id;

  if node_node_type = 'folder' then
    raise exception 'Folders do not have a slug to rename';
  end if;

  parent_prefix := app_private.compose_document_slug_prefix(node_parent_id);

  with recursive subtree as (
    select
      dt.id,
      dt.node_type,
      case
        when parent_prefix = '' then p_new_slug
        else parent_prefix || '/' || p_new_slug
      end as accum
    from app_public.document_tree dt
    where dt.id = p_node_id

    union all

    select
      c.id,
      c.node_type,
      case
        when c.node_type = 'folder' then s.accum
        when s.accum = '' then c.slug
        else s.accum || '/' || c.slug
      end
    from app_public.document_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.document_tree dt
  set slug = case when dt.id = p_node_id then p_new_slug else dt.slug end,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_by = user_id,
      updated_at = now()
  from subtree s
  where dt.id = s.id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.rename_document_node_slug_impl(uuid, text) to ":DB_ROLE_USER";
