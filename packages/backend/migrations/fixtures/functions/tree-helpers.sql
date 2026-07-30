create or replace function app_private.add_tree_node_impl(
  p_table regclass,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default 'a0',
  p_node_type text default null,
  p_name text default '',
  p_ref_column text default 'document_id',
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
begin
  return app_private.add_tree_node_with_id_impl(
    p_table, uuidv7(), p_parent_id, p_slug, p_document_id, p_order_index, p_node_type, p_name,
    p_ref_column, p_permission
  );
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.add_tree_node_with_id_impl(
  p_table regclass,
  p_id uuid,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid,
  p_order_index text,
  p_node_type text,
  p_name text,
  p_ref_column text default 'document_id',
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  id_label text := replace(p_id::text, '-', '_');
  parent_path ltree;
  parent_slug_path text;
  parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  if p_parent_id is not null then
    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into strict parent_path, parent_slug_path, parent_sort_path
    using p_parent_id;

    new_path := parent_path || id_label::ltree;
    new_slug_path := case
      when parent_slug_path is null or parent_slug_path = '' then p_slug
      else parent_slug_path || '/' || p_slug
    end;
    new_sort_path := parent_sort_path || '/' || p_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := p_slug;
    new_sort_path := p_order_index;
  end if;

  if p_node_type is not null then
    execute format(
      'insert into %1$s (id, parent_id, %2$I, path, slug, slug_path, order_index, sort_path, node_type, name, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::%1$s_node_type, $10, $11, $11)
       on conflict (id) do nothing',
      p_table, p_ref_column
    ) using p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_node_type, p_name, user_id;
  else
    execute format(
      'insert into %1$s (id, parent_id, %2$I, path, slug, slug_path, order_index, sort_path, name, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       on conflict (id) do nothing',
      p_table, p_ref_column
    ) using p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_name, user_id;
  end if;

  return p_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.move_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_parent_id uuid,
  p_new_order_index text default null,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  old_path ltree;
  old_sort_path text collate "C";
  new_parent_path ltree;
  new_parent_slug_path text;
  new_parent_sort_path text collate "C";
  new_path ltree;
  new_slug_path text;
  new_sort_path text collate "C";
  node_slug text;
  final_order_index text collate "C";
  id_label text := replace(p_node_id::text, '-', '_');
  user_id text := current_setting('jwt.claims.user_id', true);
  is_descendant boolean;
begin
  perform app_private.assert_permission(p_permission);

  execute format(
    'select path, sort_path, slug, order_index from %s where id = $1',
    p_table
  ) into strict old_path, old_sort_path, node_slug, final_order_index
  using p_node_id;

  final_order_index := coalesce(p_new_order_index, final_order_index);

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
    new_slug_path := case
      when new_parent_slug_path is null or new_parent_slug_path = '' then node_slug
      else new_parent_slug_path || '/' || node_slug
    end;
    new_sort_path := new_parent_sort_path || '/' || final_order_index;
  else
    new_path := id_label::ltree;
    new_slug_path := node_slug;
    new_sort_path := final_order_index;
  end if;

  execute format(
    'update %s set
      parent_id = $1, path = $2, slug_path = $3, order_index = $4, sort_path = $5,
      updated_by = $6, updated_at = now()
    where id = $7',
    p_table
  ) using p_new_parent_id, new_path, new_slug_path, final_order_index, new_sort_path, user_id, p_node_id;

  -- Rebuild slug_path for the entire subtree by walking top-down: each node's
  -- new slug_path is its parent's new slug_path + '/' + its own slug. `path`
  -- (the id-based ltree) supplies the descendant set via GIST index; the
  -- recursive CTE then materializes the hierarchy in order so a child reads
  -- its parent's already-recomputed slug_path within the same statement.
  execute format(
    'with recursive walk as (
       select id, slug_path from %1$s where id = $7
       union all
       select c.id,
              case when w.slug_path = '''' or w.slug_path is null
                   then c.slug
                   else w.slug_path || ''/'' || c.slug
              end
       from walk w join %1$s c on c.parent_id = w.id
     )
     update %1$s dt
     set slug_path = walk.slug_path,
         path = $1 || subpath(dt.path, nlevel($2)),
         sort_path = $5 || substring(dt.sort_path from length($6) + 1),
         updated_at = now()
     from walk
     where dt.path <@ $2 and dt.id != $7 and dt.id = walk.id',
    p_table
  ) using new_path, old_path, new_slug_path, final_order_index, new_sort_path, old_sort_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.reorder_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_new_order_index text,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  old_sort_path text collate "C";
  new_sort_path text collate "C";
  parent_sort_path text collate "C";
  node_path ltree;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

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
  p_new_slug text,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  node_path ltree;
  parent_slug_path text;
  new_slug_path text;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  execute format(
    'select dt.path, p.slug_path
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict node_path, parent_slug_path
  using p_node_id;

  new_slug_path := case
    when parent_slug_path is null or parent_slug_path = '' then p_new_slug
    else parent_slug_path || '/' || p_new_slug
  end;

  execute format(
    'update %s set slug = $1, slug_path = $2, updated_by = $3, updated_at = now()
     where id = $4',
    p_table
  ) using p_new_slug, new_slug_path, user_id, p_node_id;

  -- Cascade the new slug_path to descendants. Same top-down walk as move:
  -- `path <@` gives the descendant set; the recursive CTE rebuilds each
  -- node's slug_path from its parent's freshly-rewritten value.
  execute format(
    'with recursive walk as (
       select id, slug_path from %1$s where id = $3
       union all
       select c.id,
              case when w.slug_path = '''' or w.slug_path is null
                   then c.slug
                   else w.slug_path || ''/'' || c.slug
              end
       from walk w join %1$s c on c.parent_id = w.id
     )
     update %1$s dt set slug_path = walk.slug_path, updated_at = now()
     from walk
     where dt.path <@ $1 and dt.id != $3 and dt.id = walk.id',
    p_table
  ) using node_path, new_slug_path, p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer;


create or replace function app_private.delete_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  deleted_id uuid;
begin
  perform app_private.assert_permission(p_permission);

  execute format('delete from %s where id = $1 returning id', p_table)
  into deleted_id using p_node_id;
  return deleted_id;
end;
$$ language plpgsql volatile security definer;

drop function if exists app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, jsonb);
drop function if exists app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, text);
drop function if exists app_private.add_tree_node_with_id_impl(regclass, uuid, uuid, text, uuid, text, text, text);
drop function if exists app_private.move_tree_node_impl(regclass, uuid, uuid, text);
drop function if exists app_private.reorder_tree_node_impl(regclass, uuid, text);
drop function if exists app_private.rename_tree_node_slug_impl(regclass, uuid, text);
drop function if exists app_private.delete_tree_node_impl(regclass, uuid);
grant execute on function app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, text, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.add_tree_node_with_id_impl(regclass, uuid, uuid, text, uuid, text, text, text, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.move_tree_node_impl(regclass, uuid, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.reorder_tree_node_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.rename_tree_node_slug_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.delete_tree_node_impl(regclass, uuid, app_public.permission) to ":DB_ROLE_USER";
