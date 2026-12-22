create or replace function app_private.slugify(p_text text) returns text
language sql stable as $$
  select regexp_replace(
    regexp_replace(
      lower(public.unaccent('public.unaccent'::regdictionary, coalesce(p_text, ''))),
      '[^a-z0-9._~-]+', '-', 'g'
    ),
    '^[-._~]+|[-._~]+$', '', 'g'
  )
$$;

comment on function app_private.slugify(text) is 'URL-safe slug of a display name: accents stripped, lowercased, runs of other characters collapsed to `-`. Empty when nothing URL-safe is left.';


create or replace function app_private.lock_tree(p_table regclass, p_shared boolean default false) returns void
language plpgsql volatile as $$
begin
  if p_table in ('app_public.document_tree'::regclass, 'app_public.symbol_tree'::regclass) then
    perform app_private.get_or_create_current_publish();
  end if;
  if p_shared then
    perform pg_advisory_xact_lock_shared(hashtext('app_private.tree'), p_table::oid::int);
  else
    perform pg_advisory_xact_lock(hashtext('app_private.tree'), p_table::oid::int);
  end if;
end;
$$;

comment on function app_private.lock_tree(regclass, boolean) is 'Transaction lock serializing path rewrites of a tree, taken before its rows are read: inserts share it, rewrites hold it exclusively, and no transaction upgrades a shared hold. Publishable trees take the draft publish first, creating it when missing, in the order collection writes take it.';


create or replace function app_private.place_tree_order_key(
  p_table regclass,
  p_parent_id uuid,
  p_key text default null,
  p_node_id uuid default null
) returns text as $$
begin
  -- Tree inserts share the tree lock, so placements below one parent take their own.
  perform pg_advisory_xact_lock(hashtext('app_private.tree_children'), hashtext(p_table::text || '/' || coalesce(p_parent_id::text, '')));
  return app_private.place_order_key(p_table, 'parent_id', p_parent_id, p_key, p_node_id);
end;
$$ language plpgsql volatile;

comment on function app_private.place_tree_order_key(regclass, uuid, text, uuid) is 'The order key of node `p_node_id` below `p_parent_id` (null: the root) in a tree table: `p_key`, or the key right after another child holding it; after the last child for a null key. Holds a transaction lock that serializes placements below that parent.';


create or replace function app_private.add_tree_node_impl(
  p_table regclass,
  p_parent_id uuid,
  p_slug text,
  p_document_id uuid default null,
  p_order_index text default null,
  p_node_type text default null,
  p_name text default '',
  p_ref_column text default 'document_id',
  p_permission app_public.permission default 'content_write',
  p_icon text default null
) returns uuid as $$
begin
  return app_private.add_tree_node_with_id_impl(
    p_table, uuidv7(), p_parent_id, p_slug, p_document_id, p_order_index, p_node_type, p_name,
    p_ref_column, p_permission, p_icon
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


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
  p_permission app_public.permission default 'content_write',
  p_icon text default null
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

  perform app_private.lock_tree(p_table, p_shared => true);
  p_order_index := app_private.place_tree_order_key(p_table, p_parent_id, p_order_index);
  if p_node_type = 'folder' and coalesce(p_slug, '') = '' then
    p_slug := coalesce(nullif(app_private.slugify(p_name), ''), substr(md5(random()::text), 1, 8));
  end if;

  if p_parent_id is not null then
    execute format(
      'select path, slug_path, sort_path from %s where id = $1',
      p_table
    ) into parent_path, parent_slug_path, parent_sort_path
    using p_parent_id;
    if parent_path is null then
      raise exception 'Parent node % does not exist', p_parent_id using errcode = 'BL026';
    end if;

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
      'insert into %1$s (id, parent_id, %2$I, path, slug, slug_path, order_index, sort_path, node_type, name, created_by, updated_by%3$s)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::%1$s_node_type, $10, $11, $11%4$s)
       on conflict (id) do nothing',
      p_table, p_ref_column,
      -- asset_tree has no icon column, so it is only named when one is set.
      case when p_icon is null then '' else ', icon' end,
      case when p_icon is null then '' else ', $12' end
    ) using p_id, p_parent_id, p_document_id, new_path, p_slug, new_slug_path, p_order_index, new_sort_path, p_node_type, p_name, user_id, p_icon;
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
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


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

  perform app_private.lock_tree(p_table);
  execute format(
    'select path, sort_path, slug, order_index from %s where id = $1',
    p_table
  ) into strict old_path, old_sort_path, node_slug, final_order_index
  using p_node_id;

  final_order_index := app_private.place_tree_order_key(
    p_table, p_new_parent_id, coalesce(p_new_order_index, final_order_index), p_node_id
  );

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
    ) into new_parent_path, new_parent_slug_path, new_parent_sort_path
    using p_new_parent_id;
    if new_parent_path is null then
      raise exception 'Parent node % does not exist', p_new_parent_id using errcode = 'BL026';
    end if;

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
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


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
  parent_id uuid;
  node_path ltree;
  user_id text := current_setting('jwt.claims.user_id', true);
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format(
    'select dt.sort_path, p.sort_path, dt.path, dt.parent_id
     from %1$s dt left join %1$s p on p.id = dt.parent_id
     where dt.id = $1',
    p_table
  ) into strict old_sort_path, parent_sort_path, node_path, parent_id
  using p_node_id;
  p_new_order_index := app_private.place_tree_order_key(p_table, parent_id, p_new_order_index, p_node_id);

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
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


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

  perform app_private.lock_tree(p_table);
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
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.delete_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_permission app_public.permission default 'content_write'
) returns uuid as $$
declare
  deleted_id uuid;
begin
  perform app_private.assert_permission(p_permission);

  perform app_private.lock_tree(p_table);
  execute format('delete from %s where id = $1 returning id', p_table)
  into deleted_id using p_node_id;
  return deleted_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

create or replace function app_private.update_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_name text,
  p_slug text,
  p_icon text
) returns uuid as $$
declare
  current_slug text;
begin
  perform app_private.assert_content_write();

  execute format('select slug from %s where id = $1', p_table)
    into strict current_slug using p_node_id;

  if p_slug is not null and current_slug is not null and p_slug is distinct from current_slug then
    if p_table = 'app_public.document_tree'::regclass then
      perform app_private.rename_document_node_slug_impl(p_node_id, p_slug);
    else
      perform app_private.rename_tree_node_slug_impl(p_table, p_node_id, p_slug);
    end if;
  end if;

  execute format(
    'update %s set name = coalesce($1, name), icon = $2, updated_by = $3, updated_at = now()
     where id = $4 and (name, icon) is distinct from (coalesce($1, name), $2)',
    p_table
  ) using p_name, p_icon, current_setting('jwt.claims.user_id', true), p_node_id;

  return p_node_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.duplicate_tree_node_impl(
  p_table regclass,
  p_node_id uuid,
  p_order_index text
) returns uuid as $$
declare
  is_document_tree boolean := p_table = 'app_public.document_tree'::regclass;
  src_parent_id uuid;
  src_slug text;
  src_name text;
  src_icon text;
  src_document_id uuid;
  src_node_type text;
  src_type text;
  src_variant_id uuid;
  new_document_id uuid := uuidv7();
  new_id uuid;
  new_name text;
  slug_prefix text;
  slug_base text;
  candidate text;
  suffix int := 1;
  taken boolean;
begin
  perform app_private.assert_content_write();

  perform app_private.lock_tree(p_table);
  execute format(
    'select parent_id, slug, name, icon, document_id, node_type::text from %s where id = $1',
    p_table
  ) into strict src_parent_id, src_slug, src_name, src_icon, src_document_id, src_node_type
  using p_node_id;

  if src_document_id is null then
    raise exception 'Only documents can be duplicated, not folders';
  end if;

  if is_document_tree then
    select type into src_type from app_public.document_tree where id = p_node_id;
    slug_prefix := app_private.compose_document_slug_prefix(src_parent_id);
  else
    execute format('select slug_path from %s where id = $1', p_table)
      into slug_prefix using src_parent_id;
    slug_prefix := coalesce(slug_prefix, '');
  end if;

  slug_base := coalesce(nullif(src_slug, ''), 'home') || '-copy';
  candidate := slug_base;
  loop
    execute format('select exists(select 1 from %s where slug_path = $1)', p_table)
      into taken
      using case when slug_prefix = '' then candidate else slug_prefix || '/' || candidate end;
    exit when not taken;
    suffix := suffix + 1;
    candidate := slug_base || '-' || suffix;
  end loop;

  new_name := case when src_name = '' then '' else src_name || ' (copy)' end;
  src_variant_id := app_private.baseline_variant_id(src_document_id);

  perform app_public.create_document_from_template(new_document_id, src_document_id);

  if is_document_tree then
    new_id := app_private.add_document_node_impl(
      src_parent_id, candidate, 'document', new_document_id, p_order_index, new_name, src_type, src_icon
    );
  else
    new_id := app_private.add_tree_node_impl(
      p_table, src_parent_id, candidate, new_document_id, p_order_index, src_node_type, new_name,
      p_icon => src_icon
    );
  end if;

  -- After the tree insert so the content_hash change queues publish_content for the new node.
  update app_public.document_variant nv
  set content_hash = ov.content_hash
  from app_public.document_variant ov
  where nv.id = new_document_id and ov.id = src_variant_id;

  return new_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.add_tree_node_impl(regclass, uuid, text, uuid, text, text, text, text, app_public.permission, text) to ":DB_ROLE_USER";
grant execute on function app_private.add_tree_node_with_id_impl(regclass, uuid, uuid, text, uuid, text, text, text, text, app_public.permission, text) to ":DB_ROLE_USER";
grant execute on function app_private.move_tree_node_impl(regclass, uuid, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.reorder_tree_node_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.rename_tree_node_slug_impl(regclass, uuid, text, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.delete_tree_node_impl(regclass, uuid, app_public.permission) to ":DB_ROLE_USER";
grant execute on function app_private.update_tree_node_impl(regclass, uuid, text, text, text) to ":DB_ROLE_USER";
grant execute on function app_private.duplicate_tree_node_impl(regclass, uuid, text) to ":DB_ROLE_USER";
grant execute on function app_private.slugify(text) to ":DB_ROLE_USER";
