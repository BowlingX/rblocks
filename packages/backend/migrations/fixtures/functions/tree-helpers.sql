create or replace function app_private.add_tree_node_impl(
  p_table regclass,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default 'a0',
  p_node_type text default null,
  p_metadata jsonb default '{}'
) returns uuid as $$
declare
  new_id uuid := uuidv7();
  id_label text := replace(new_id::text, '-', '_');
  slug_label text := replace(p_slug, '-', '_');
  parent_path ltree;
  parent_slug_path ltree;
  parent_sort_path text;
  new_path ltree;
  new_slug_path ltree;
  new_sort_path text;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  if not app_public.is_authenticated() then
    raise exception 'Permission denied: authentication required';
  end if;

  if p_parent_id is not null then
    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into strict parent_path, parent_slug_path, parent_sort_path
    using p_parent_id;

    new_path := parent_path || id_label::ltree;
    new_slug_path := parent_slug_path || slug_label::ltree;
    new_sort_path := parent_sort_path || '/' || p_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := slug_label::ltree;
    new_sort_path := p_order_index;
  end if;

  if p_node_type is not null then
    execute format(
      'insert into %s (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, node_type, metadata, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)',
      p_table
    ) using new_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_node_type, p_metadata, user_id;
  else
    execute format(
      'insert into %s (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, metadata, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)',
      p_table
    ) using new_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_metadata, user_id;
  end if;

  return new_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.move_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null
) returns uuid as $$
declare
  old_path ltree;
  old_slug_path ltree;
  old_sort_path text;
  new_parent_path ltree;
  new_parent_slug_path ltree;
  new_parent_sort_path text;
  new_path ltree;
  new_slug_path ltree;
  new_sort_path text;
  node_slug text;
  final_order_index text;
  id_label text := replace(p_node_id::text, '-', '_');
  slug_label text;
  user_id text := current_setting('jwt.claims.user_id', true);
  is_descendant boolean;
begin
  execute format(
    'select path, slug_path, sort_path, slug, order_index from %s where id = $1',
    p_table
  ) into strict old_path, old_slug_path, old_sort_path, node_slug, final_order_index
  using p_node_id;

  final_order_index := coalesce(p_new_order_index, final_order_index);
  slug_label := replace(node_slug, '-', '_');

  if p_new_parent_id is not null then
    execute format(
      'select exists(select 1 from %s where id = $1 and path <@ $2)',
      p_table
    ) into is_descendant
    using p_new_parent_id, old_path;

    if is_descendant then
      raise exception 'Cannot move node into its own subtree';
    end if;

    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into strict new_parent_path, new_parent_slug_path, new_parent_sort_path
    using p_new_parent_id;

    new_path := new_parent_path || id_label::ltree;
    new_slug_path := new_parent_slug_path || slug_label::ltree;
    new_sort_path := new_parent_sort_path || '/' || final_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := slug_label::ltree;
    new_sort_path := final_order_index;
  end if;

  execute format(
    'update %s set
      parent_id = $1, path = $2, slug_path = $3, order_index = $4, sort_path = $5,
      updated_by = $6, updated_at = now()
    where id = $7',
    p_table
  ) using p_new_parent_id, new_path, new_slug_path, final_order_index, new_sort_path, user_id, p_node_id;

  execute format(
    'update %s set
      path = $1 || subpath(path, nlevel($2)),
      slug_path = $3 || subpath(slug_path, nlevel($4)),
      sort_path = $5 || substring(sort_path from length($6) + 1),
      updated_at = now()
    where path <@ $2 and id != $7',
    p_table
  ) using new_path, old_path, new_slug_path, old_slug_path, new_sort_path, old_sort_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.reorder_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_order_index text
) returns uuid as $$
declare
  old_sort_path text;
  new_sort_path text;
  parent_sort_path text;
  node_path ltree;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  execute format(
    'select dt.sort_path, p.sort_path, dt.path
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict old_sort_path, parent_sort_path, node_path
  using p_node_id;

  if parent_sort_path is not null then
    new_sort_path := parent_sort_path || '/' || p_new_order_index;
  else
    new_sort_path := p_new_order_index;
  end if;

  execute format(
    'update %s set order_index = $1, sort_path = $2, updated_by = $3, updated_at = now()
     where id = $4',
    p_table
  ) using p_new_order_index, new_sort_path, user_id, p_node_id;

  execute format(
    'update %s set
      sort_path = $1 || substring(sort_path from length($2) + 1),
      updated_at = now()
    where path <@ $3 and id != $4',
    p_table
  ) using new_sort_path, old_sort_path, node_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.rename_tree_node_slug_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_slug text
) returns uuid as $$
declare
  old_slug_path ltree;
  new_slug_label text := replace(p_new_slug, '-', '_');
  new_slug_path ltree;
  parent_slug_path ltree;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  execute format(
    'select dt.slug_path, p.slug_path
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict old_slug_path, parent_slug_path
  using p_node_id;

  if parent_slug_path is not null then
    new_slug_path := parent_slug_path || new_slug_label::ltree;
  else
    new_slug_path := new_slug_label::ltree;
  end if;

  execute format(
    'update %s set slug_path = $1 || subpath(slug_path, nlevel($2)), updated_at = now()
     where slug_path <@ $2 and id != $3',
    p_table
  ) using new_slug_path, old_slug_path, p_node_id;

  execute format(
    'update %s set slug = $1, slug_path = $2, updated_by = $3, updated_at = now()
     where id = $4',
    p_table
  ) using p_new_slug, new_slug_path, user_id, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.delete_tree_node_impl(
  p_table regclass,
  p_node_id uuid
) returns uuid as $$
declare
  deleted_id uuid;
begin
  execute format('delete from %s where id = $1 returning id', p_table)
  into deleted_id using p_node_id;
  return deleted_id;
end;
$$ language plpgsql volatile security definer;

grant execute on function app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, jsonb) to ":DB_ROLE_USER";
grant execute on function app_private.move_tree_node_impl(regclass, uuid, uuid, text) to ":DB_ROLE_USER";
grant execute on function app_private.reorder_tree_node_impl(regclass, uuid, text) to ":DB_ROLE_USER";
grant execute on function app_private.rename_tree_node_slug_impl(regclass, uuid, text) to ":DB_ROLE_USER";
grant execute on function app_private.delete_tree_node_impl(regclass, uuid) to ":DB_ROLE_USER";
