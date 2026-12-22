create or replace function app_private.publish_submitter(p_publish_id uuid)
returns text as $$
  select coalesce(submitted_by, created_by) from app_public.publish where id = p_publish_id;
$$ language sql stable;

create or replace function app_private.publish_submitter_via(p_publish_id uuid)
returns text as $$
  select case when submitted_by is not null then submitted_via end from app_public.publish where id = p_publish_id;
$$ language sql stable;

comment on function app_private.publish_submitter_via(uuid) is 'The OAuth client the submitter of a publish acted through; null for a session someone signed in to directly and when no submitter is recorded.';

create or replace function app_private.compose_published_slug_prefix(
  p_parent_id uuid
) returns text as $$
declare
  prefix text;
begin
  if p_parent_id is null then return ''; end if;

  with recursive anc as (
    select id, parent_id, slug, node_type, 1 as depth
    from app_public.published_tree where id = p_parent_id
    union all
    select p.id, p.parent_id, p.slug, p.node_type, anc.depth + 1
    from app_public.published_tree p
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

grant execute on function app_private.compose_published_slug_prefix(uuid) to ":DB_ROLE_USER";


create or replace function app_private.compose_published_slug_path(
  p_parent_id uuid,
  p_slug text,
  p_node_type app_public.document_tree_node_type
) returns text as $$
declare
  prefix text;
begin
  if p_node_type = 'folder' then return null; end if;

  prefix := app_private.compose_published_slug_prefix(p_parent_id);

  if prefix = '' then return p_slug; end if;
  return prefix || '/' || p_slug;
end;
$$ language plpgsql stable;

grant execute on function app_private.compose_published_slug_path(uuid, text, app_public.document_tree_node_type) to ":DB_ROLE_USER";


create or replace function app_private.ensure_published_folder_ancestors(
  p_draft_id uuid
) returns void as $$
declare
  v_folder record;
begin
  -- Top-down, one row at a time: each insert reads its parent's path from the row before it.
  for v_folder in
    with recursive missing as (
      select dt.id, dt.parent_id, dt.node_type, dt.order_index, dt.name, dt.icon, 0 as depth
      from app_public.document_tree dt
      where dt.id = (
        select parent_id from app_public.document_tree where id = p_draft_id
      )
      union all
      select p.id, p.parent_id, p.node_type, p.order_index, p.name, p.icon, m.depth + 1
      from app_public.document_tree p
      inner join missing m on m.parent_id = p.id
    )
    select * from missing m
    where m.node_type = 'folder'
      and not exists (select 1 from app_public.published_tree p where p.id = m.id)
    order by m.depth desc
  loop
    insert into app_public.published_tree
      (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
       name, type, node_type, icon, published_at, published_by)
    select
      v_folder.id, v_folder.parent_id, null,
      coalesce(parent.path, ''::ltree) operator(public.||)
        replace(v_folder.id::text, '-', '_')::ltree,
      null, null, v_folder.order_index,
      coalesce(parent.sort_path || '/', '') || v_folder.order_index,
      v_folder.name, null, 'folder', v_folder.icon,
      now(), app_public.current_user_id()
    from (select 1) as one
    left join app_public.published_tree parent on parent.id = v_folder.parent_id
    on conflict (id) do nothing;
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.ensure_published_folder_ancestors(uuid) to ":DB_ROLE_USER";


create or replace function app_private.recompute_published_subtree(
  p_root_id uuid
) returns void as $$
begin
  with recursive subtree as (
    select pt.id, pt.parent_id, pt.slug, pt.node_type, pt.order_index,
           coalesce(parent.path, ''::ltree) operator(public.||)
             replace(pt.id::text, '-', '_')::ltree as np,
           coalesce(parent.sort_path, '') || case when parent.sort_path is null then '' else '/' end || pt.order_index as nsp,
           case
             when pt.node_type = 'folder' then app_private.compose_published_slug_prefix(pt.parent_id)
             when app_private.compose_published_slug_prefix(pt.parent_id) = '' then pt.slug
             else app_private.compose_published_slug_prefix(pt.parent_id) || '/' || pt.slug
           end as accum
    from app_public.published_tree pt
    left join app_public.published_tree parent on parent.id = pt.parent_id
    where pt.id = p_root_id

    union all

    select c.id, c.parent_id, c.slug, c.node_type, c.order_index,
           s.np operator(public.||) replace(c.id::text, '-', '_')::ltree,
           s.nsp || '/' || c.order_index,
           case
             when c.node_type = 'folder' then s.accum
             when s.accum = '' then c.slug
             else s.accum || '/' || c.slug
           end
    from app_public.published_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.published_tree pt
  set path = s.np,
      sort_path = s.nsp,
      slug_path = case when s.node_type = 'folder' then null else s.accum end,
      updated_at = now()
  from subtree s
  where pt.id = s.id
    and (pt.path, pt.sort_path, pt.slug_path)
      is distinct from (s.np, s.nsp, case when s.node_type = 'folder' then null else s.accum end);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.recompute_published_subtree(uuid) to ":DB_ROLE_USER";


create or replace function app_private.recompute_published_symbol_subtree(
  p_root_id uuid
) returns void as $$
  with recursive subtree as (
    select ps.id, concat_ws('/', parent.slug_path, ps.slug) as slug_path
    from app_public.published_symbol_tree ps
    left join app_public.published_symbol_tree parent on parent.id = ps.parent_id
    where ps.id = p_root_id
    union all
    select c.id, concat_ws('/', s.slug_path, c.slug)
    from app_public.published_symbol_tree c
    inner join subtree s on c.parent_id = s.id
  )
  update app_public.published_symbol_tree ps
  set slug_path = s.slug_path, updated_at = now()
  from subtree s
  where ps.id = s.id and ps.slug_path is distinct from s.slug_path;
$$ language sql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.upsert_published_symbol_node(
  p_id uuid
) returns void as $$
declare
  v_st app_public.symbol_tree;
begin
  select * into v_st from app_public.symbol_tree where id = p_id;
  if not found then
    raise exception 'apply_op_add: source row % not found in draft', p_id;
  end if;

  if v_st.parent_id is not null
     and not exists (select 1 from app_public.published_symbol_tree where id = v_st.parent_id) then
    perform app_private.upsert_published_symbol_node(v_st.parent_id);
  end if;

  insert into app_public.published_symbol_tree
    (id, parent_id, document_id, slug, slug_path, order_index, name, node_type, icon, published_by)
  values
    (v_st.id, v_st.parent_id, v_st.document_id, v_st.slug,
     concat_ws('/', (
       select ps.slug_path from app_public.published_symbol_tree ps where ps.id = v_st.parent_id
     ), v_st.slug),
     v_st.order_index, v_st.name, v_st.node_type, v_st.icon, app_public.current_user_id())
  on conflict (id) do update set
    parent_id = excluded.parent_id,
    document_id = excluded.document_id,
    slug = excluded.slug,
    order_index = excluded.order_index,
    name = excluded.name,
    node_type = excluded.node_type,
    icon = excluded.icon,
    published_at = now(),
    published_by = excluded.published_by,
    updated_at = now();

  perform app_private.recompute_published_symbol_subtree(v_st.id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.upsert_published_symbol_node(uuid) is 'Mirrors a draft symbol tree node, and the unpublished folders above it, into the live symbol tree; its published subtree follows a changed slug.';


create or replace function app_private.assert_live_move_acyclic(
  p_tree app_public.publish_tree_kind,
  p_node_id uuid,
  p_new_parent_id uuid
) returns void as $$
begin
  if exists (
    with recursive ancestors as (
      select p_new_parent_id as id
      union all
      select coalesce(pt.parent_id, ps.parent_id)
      from ancestors a
      left join app_public.published_tree pt on p_tree = 'document' and pt.id = a.id
      left join app_public.published_symbol_tree ps on p_tree = 'symbol' and ps.id = a.id
      where coalesce(pt.parent_id, ps.parent_id) is not null
    ) cycle id set is_cycle using trail
    select from ancestors where id = p_node_id
  ) then
    raise exception 'apply_op_move: % cannot move into its own live subtree', p_node_id;
  end if;
end;
$$ language plpgsql stable;

comment on function app_private.assert_live_move_acyclic(app_public.publish_tree_kind, uuid, uuid) is 'Raises when moving a live node under `p_new_parent_id` would make it its own ancestor, which a partial publish of the draft moves can reach.';


create or replace function app_private.take_document_offline(
  p_op app_public.publish_operation,
  p_document_id uuid
) returns void as $$
begin
  with offline as (
    update app_public.document_variant
    set published_data        = null,
        published_metadata    = null,
        published_at          = null,
        published_by          = null,
        status                = 'draft',
        updated_at            = now()
    where document_id = p_document_id
      and published_data is not null
    returning id, document_id
  )
  insert into app_public.document_publish_history
    (document_id, variant_id, publish_id, content, metadata, data, action, created_by, published_by)
  select o.document_id, o.id, p_op.publish_id,
         null, null, null, 'unpublish', p_op.created_by, app_private.publish_submitter(p_op.publish_id)
  from offline o;

  -- After the variant update: every writer locks the variant before its refs.
  perform app_private.unpublish_variant_refs(v.id)
  from app_public.document_variant v
  where v.document_id = p_document_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.take_document_offline(app_public.publish_operation, uuid) is 'Clears the published content and references of every variant of a document whose node a publish deletes, so a published-content token cannot read it by id anymore.';


create or replace function app_private.apply_symbol_tree_op(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_parent_id uuid := nullif(p_op.payload->>'new_parent_id', '')::uuid;
  v_document_id uuid := nullif(p_op.expected_prior_state->>'document_id', '')::uuid;
  v_old_parent_id uuid;
begin
  case p_op.operation
    when 'add' then
      perform app_private.upsert_published_symbol_node(p_op.target_id);
    when 'move' then
      select parent_id into v_old_parent_id
      from app_public.published_symbol_tree where id = p_op.target_id;
      if not found then return; end if;
      if v_new_parent_id is not null
         and not exists (select 1 from app_public.published_symbol_tree where id = v_new_parent_id) then
        raise exception 'apply_op_move: new parent % not in published symbol tree', v_new_parent_id;
      end if;
      perform app_private.assert_live_move_acyclic(p_op.tree, p_op.target_id, v_new_parent_id);
      update app_public.published_symbol_tree
      set parent_id = v_new_parent_id,
          order_index = p_op.payload->>'new_order_index',
          updated_at = now()
      where id = p_op.target_id;
      if v_old_parent_id is distinct from v_new_parent_id then
        perform app_private.recompute_published_symbol_subtree(p_op.target_id);
      end if;
    when 'rename_slug' then
      update app_public.published_symbol_tree
      set slug = p_op.payload->>'new_slug', updated_at = now()
      where id = p_op.target_id;
      perform app_private.recompute_published_symbol_subtree(p_op.target_id);
    when 'update_metadata' then
      update app_public.published_symbol_tree
      set name = coalesce(p_op.payload->>'name', name),
          icon = case when p_op.payload ? 'icon' then p_op.payload->>'icon' else icon end,
          updated_at = now()
      where id = p_op.target_id;
    when 'delete' then
      delete from app_public.published_symbol_tree where id = p_op.target_id;
      if v_document_id is null then return; end if;
      perform app_private.take_document_offline(p_op, v_document_id);
      perform app_private.cascade_published_delete(
        p_op.tree, p_op.target_id, v_document_id, p_op.publish_id
      );
    else
      raise exception 'Unknown op: %', p_op.operation;
  end case;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_symbol_tree_op(app_public.publish_operation) is 'Applies one symbol tree operation to the live symbol tree; slug paths below the node are recomputed only when a rename or a parent change can move them.';


create or replace function app_private.apply_op_add(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_dt app_public.document_tree;
  v_path ltree;
  v_sort_path text collate "C";
  v_slug_path text;
begin
  select * into v_dt from app_public.document_tree where id = p_op.target_id;
  if v_dt.id is null then
    raise exception 'apply_op_add: source row % not found in draft', p_op.target_id;
  end if;

  if v_dt.parent_id is not null then
    perform app_private.ensure_published_folder_ancestors(v_dt.id);
  end if;

  v_path := coalesce(
    (select path from app_public.published_tree where id = v_dt.parent_id),
    ''::ltree
  ) operator(public.||) replace(v_dt.id::text, '-', '_')::ltree;
  v_sort_path := coalesce(
    (select sort_path from app_public.published_tree where id = v_dt.parent_id),
    ''
  ) || case when v_dt.parent_id is null then '' else '/' end || v_dt.order_index;
  v_slug_path := app_private.compose_published_slug_path(
    v_dt.parent_id, v_dt.slug, v_dt.node_type
  );

  insert into app_public.published_tree
    (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
     name, type, node_type, icon, published_at, published_by)
  values
    (v_dt.id, v_dt.parent_id, v_dt.document_id, v_path, v_dt.slug, v_slug_path,
     v_dt.order_index, v_sort_path, v_dt.name, v_dt.type, v_dt.node_type, v_dt.icon,
     now(), app_public.current_user_id())
  on conflict (id) do update set
    parent_id = excluded.parent_id,
    document_id = excluded.document_id,
    path = excluded.path,
    slug = excluded.slug,
    slug_path = excluded.slug_path,
    order_index = excluded.order_index,
    sort_path = excluded.sort_path,
    name = excluded.name,
    type = excluded.type,
    node_type = excluded.node_type,
    icon = excluded.icon,
    published_at = excluded.published_at,
    published_by = excluded.published_by,
    updated_at = now();
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_move(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_parent_id uuid := nullif(p_op.payload->>'new_parent_id', '')::uuid;
  v_new_order_index text := p_op.payload->>'new_order_index';
  v_id_label text := replace(p_op.target_id::text, '-', '_');
  v_new_parent_path ltree;
  v_new_parent_sort_path text collate "C";
  v_new_path ltree;
  v_new_sort_path text collate "C";
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  if v_new_parent_id is not null then
    if not exists (select 1 from app_public.published_tree where id = v_new_parent_id) then
      raise exception 'apply_op_move: new parent % not in published tree', v_new_parent_id;
    end if;
    perform app_private.assert_live_move_acyclic(p_op.tree, p_op.target_id, v_new_parent_id);
    select path, sort_path
    into v_new_parent_path, v_new_parent_sort_path
    from app_public.published_tree where id = v_new_parent_id;
    v_new_path := v_new_parent_path operator(public.||) v_id_label::ltree;
    v_new_sort_path := v_new_parent_sort_path || '/' || v_new_order_index;
  else
    v_new_path := v_id_label::ltree;
    v_new_sort_path := v_new_order_index;
  end if;

  update app_public.published_tree
  set parent_id = v_new_parent_id,
      order_index = v_new_order_index,
      path = v_new_path,
      sort_path = v_new_sort_path,
      updated_at = now()
  where id = p_op.target_id;

  perform app_private.recompute_published_subtree(p_op.target_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_rename_slug(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_new_slug text := p_op.payload->>'new_slug';
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  update app_public.published_tree
  set slug = v_new_slug, updated_at = now()
  where id = p_op.target_id;

  perform app_private.recompute_published_subtree(p_op.target_id);
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_update_metadata(
  p_op app_public.publish_operation
) returns void as $$
begin
  if not exists (select 1 from app_public.published_tree where id = p_op.target_id) then
    return;
  end if;

  update app_public.published_tree
  set name = coalesce(p_op.payload->>'name', name),
      type = case when p_op.payload ? 'type' then p_op.payload->>'type' else type end,
      icon = case when p_op.payload ? 'icon' then p_op.payload->>'icon' else icon end,
      updated_at = now()
  where id = p_op.target_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


-- Serialises a published_tree subtree (rooted at p_root_id) + each wrapped
-- document's default-variant published_data/metadata/data into a single jsonb
-- array. Bytea columns are base64-encoded (jsonb can't carry raw binary); the
-- undo path will decode with `decode(value, 'base64')` on the way back in.
create or replace function app_private.snapshot_published_subtree(
  p_root_id uuid
) returns jsonb as $$
declare
  v_root_path ltree;
begin
  select path into v_root_path
  from app_public.published_tree where id = p_root_id;
  if v_root_path is null then return null; end if;

  return (
    select jsonb_agg(
      jsonb_build_object(
        'tree_row', to_jsonb(pt.*),
        'document', case when pt.document_id is not null then (
          select jsonb_build_object(
            'id',                 d.id,
            'published_data',     v.published_data,
            'published_metadata', v.published_metadata,
            'data_b64',           encode(v.data, 'base64')
          )
          from app_public.document d
          join app_public.document_variant v
            on v.id = app_private.baseline_variant_id(d.id)
          where d.id = pt.document_id
        ) end
      )
      order by pt.path
    )
    from app_public.published_tree pt
    where pt.path operator(public.<@) v_root_path
  );
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_op_delete(
  p_op app_public.publish_operation
) returns void as $$
declare
  v_document_id uuid := nullif(p_op.expected_prior_state->>'document_id', '')::uuid;
  v_snapshot jsonb;
begin
  -- Snapshot is_null guard makes this idempotent under worker retry of a
  -- partially-applied delete (we'd otherwise overwrite a good snapshot with
  -- null after the row is already gone).
  if p_op.deleted_subtree_snapshot is null then
    v_snapshot := app_private.snapshot_published_subtree(p_op.target_id);
    if v_snapshot is not null then
      update app_public.publish_operation
      set deleted_subtree_snapshot = v_snapshot
      where id = p_op.id;
    end if;
  end if;

  delete from app_public.published_tree where id = p_op.target_id;

  if v_document_id is not null
     and not exists (select 1 from app_public.published_tree where document_id = v_document_id) then
    perform app_private.take_document_offline(p_op, v_document_id);
  end if;

  perform app_private.cascade_published_delete(
    p_op.tree, p_op.target_id, v_document_id, p_op.publish_id
  );
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


-- Called by apply_op_delete after a published_tree row is removed. Skips
-- pending ops on the same tree+target in OTHER publishes (pending / applying),
-- plus the wrapped document's publish_content. Stops the carry loop dead: an
-- op marked 'skipped' is terminal (carry-on-failure filters where status =
-- 'failed').
create or replace function app_private.cascade_published_delete(
  p_tree app_public.publish_tree_kind,
  p_target_id uuid,
  p_document_id uuid,
  p_source_publish_id uuid
) returns void as $$
begin
  -- Two separate UPDATEs (rather than one with an OR predicate) so each
  -- can use publish_operation_target_idx (tree, target_id, status) cleanly;
  -- the OR-form would force a seq-scan for the publish_content branch
  -- because it doesn't filter on tree.
  update app_public.publish_operation po
  set status = 'skipped',
      error_reason = 'superseded: target deleted by another publish',
      updated_at = now()
  from app_public.publish p
  where po.publish_id = p.id
    and po.publish_id <> p_source_publish_id
    and p.status in ('pending', 'applying')
    and po.status = 'pending'
    and po.tree = p_tree
    and po.target_id = p_target_id
    and po.operation <> 'delete';

  if p_document_id is not null then
    -- A variant's publish_content op carries the variant's tree kind
    -- (tree_kind_for_document, see document_variant_data_publish_op_trigger),
    -- so a symbol variant's op is tagged 'symbol', not 'document'. Listing
    -- both enum values (rather than dropping the predicate) still lets the
    -- planner use publish_operation_target_idx (tree, target_id, status) via
    -- two equality probes instead of a seq scan.
    update app_public.publish_operation po
    set status = 'skipped',
        error_reason = 'superseded: target deleted by another publish',
        updated_at = now()
    from app_public.publish p, app_public.document_variant v
    where po.publish_id = p.id
      and po.publish_id <> p_source_publish_id
      and p.status in ('pending', 'applying')
      and po.status = 'pending'
      and po.tree in ('document', 'symbol')
      and po.operation = 'publish_content'
      and po.target_id = v.id
      and v.document_id = p_document_id;
  end if;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.check_op_prior_state(
  p_op app_public.publish_operation
) returns boolean as $$
declare
  v_expected jsonb := p_op.expected_prior_state;
  v_live record;
begin
  if v_expected is null or p_op.operation not in ('rename_slug', 'move') then return true; end if;

  select slug, parent_id into v_live
  from app_public.published_tree where id = p_op.target_id and p_op.tree <> 'symbol'
  union all
  select slug, parent_id
  from app_public.published_symbol_tree where id = p_op.target_id and p_op.tree = 'symbol';
  if not found then return true; end if;

  if p_op.operation = 'rename_slug' then
    return v_live.slug is null or v_live.slug is not distinct from (v_expected->>'slug');
  end if;
  return v_live.parent_id is not distinct from nullif(v_expected->>'parent_id', '')::uuid;
end;
$$ language plpgsql stable security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_tree_op(p_op_id uuid) returns void as $$
declare
  v_op app_public.publish_operation;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation = 'publish_content' then return; end if;

  if not app_private.check_op_prior_state(v_op) then
    update app_public.publish_operation
    set status = 'failed',
        error_reason = 'Optimistic version check failed: target state has changed since op was recorded',
        applied_at = now(),
        updated_at = now()
    where id = v_op.id;
    return;
  end if;

  begin
    if v_op.tree = 'symbol' then
      perform app_private.apply_symbol_tree_op(v_op);
    else
      case v_op.operation
        when 'add'             then perform app_private.apply_op_add(v_op);
        when 'move'            then perform app_private.apply_op_move(v_op);
        when 'rename_slug'     then perform app_private.apply_op_rename_slug(v_op);
        when 'update_metadata' then perform app_private.apply_op_update_metadata(v_op);
        when 'delete'          then perform app_private.apply_op_delete(v_op);
        else raise exception 'Unknown op: %', v_op.operation;
      end case;
    end if;

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = app_private.publish_submitter(v_op.publish_id),
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed',
        error_reason = sqlerrm,
        applied_at = now(),
        updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_tree_op(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_tree_ops(p_publish_id uuid) returns void as $$
declare
  v_op_ids uuid[] := array(
    select id from app_private.list_pending_publish_ops(p_publish_id)
    where operation not in ('publish_content', 'unpublish')
  );
  v_op_id uuid;
begin
  perform app_private.lock_tree('app_public.published_tree');
  begin
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique deferred;
    foreach v_op_id in array v_op_ids loop
      perform app_private.apply_tree_op(v_op_id);
    end loop;
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique immediate;
  exception when unique_violation then
    set constraints app_public.published_tree_slug_path_unique,
      app_public.published_symbol_tree_slug_path_unique immediate;
    foreach v_op_id in array v_op_ids loop
      perform app_private.apply_tree_op(v_op_id);
    end loop;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_tree_ops(uuid) is 'Applies every pending tree op of a publish together, checking URL uniqueness only for the final state (see `published_tree_slug_path_unique`). When that state still collides, the batch is rolled back and the ops apply one by one, so only the op that breaks uniqueness fails.';

grant execute on function app_private.apply_tree_ops(uuid) to ":DB_ROLE_USER";


create or replace function app_private.list_pending_publish_ops(
  p_publish_id uuid
) returns setof app_public.publish_operation as $$
  select * from app_public.publish_operation
  where publish_id = p_publish_id and status = 'pending' and tree <> 'collection'
  order by
    case operation
      when 'add'             then 1
      when 'move'            then 2
      when 'rename_slug'     then 2
      when 'update_metadata' then 2
      when 'publish_content' then 3
      when 'unpublish'       then 3
      when 'delete'          then 4
    end,
    -- `id` is uuidv7 so per-row insertion order is stable;
    -- `created_at` collides because now() is constant within a transaction.
    id;
$$ language sql stable security definer set search_path = pg_catalog, public;

grant execute on function app_private.list_pending_publish_ops(uuid) to ":DB_ROLE_USER";


create or replace function app_private.start_applying_publish(
  p_publish_id uuid
) returns app_public.publish as $$
declare
  result app_public.publish;
begin
  -- Accepts 'pending' (first call) AND 'applying' (worker retry after crash).
  -- The per-op apply functions are idempotent so re-running is safe.
  update app_public.publish
  set status = 'applying', updated_at = now()
  where id = p_publish_id and status in ('pending', 'applying')
  returning * into result;

  if result.id is null then
    return result;
  end if;

  -- Capture each tree-mutation op's pre-apply live row so a future undo can
  -- restore the actual prior parent/order/slug/name/type. Fills nulls only, so
  -- retries after a partial apply keep the pre-apply state.
  update app_public.publish_operation op
  set before_tree_state = jsonb_build_object(
    'parent_id',   live.parent_id,
    'order_index', live.order_index,
    'slug',        live.slug,
    'slug_path',   live.slug_path,
    'name',        live.name,
    'type',        live.type,
    'icon',        live.icon,
    'node_type',   live.node_type,
    'document_id', live.document_id
  )
  from (
    select 'document'::app_public.publish_tree_kind as tree, id, parent_id, order_index,
           slug, slug_path, name, type, icon, node_type::text, document_id
    from app_public.published_tree
    union all
    select 'symbol'::app_public.publish_tree_kind, id, parent_id, order_index,
           slug, slug_path, name, null::text, icon, node_type::text, document_id
    from app_public.published_symbol_tree
  ) live
  where op.publish_id = p_publish_id
    and op.operation in ('move', 'rename_slug', 'update_metadata', 'delete')
    and op.before_tree_state is null
    and live.tree = op.tree
    and live.id = op.target_id;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.start_applying_publish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.finish_publish(
  p_publish_id uuid
) returns app_public.publish as $$
declare
  result app_public.publish;
  v_failed_count int;
  v_existing app_public.publish;
begin
  -- Idempotent: if already terminal, return the row as-is.
  select * into v_existing from app_public.publish where id = p_publish_id;
  if v_existing.id is null then return result; end if;
  if v_existing.status in ('applied', 'failed') then return v_existing; end if;

  select count(*) into v_failed_count
  from app_public.publish_operation
  where publish_id = p_publish_id and status = 'failed';

  update app_public.publish
  set status = (case when v_failed_count > 0 then 'failed' else 'applied' end)::app_public.publish_status,
      applied_at = now(),
      error_reason = case when v_failed_count > 0
        then v_failed_count || ' op(s) failed' else null end,
      updated_at = now()
  where id = p_publish_id and status = 'applying'
  returning * into result;

  return result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.finish_publish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.mark_op_applied(
  p_op_id uuid
) returns void as $$
  update app_public.publish_operation
  set status = 'applied', applied_at = now(), applied_by = app_private.publish_submitter(publish_id),
      applied_via = app_private.publish_submitter_via(publish_id), updated_at = now()
  where id = p_op_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.mark_op_applied(uuid) to ":DB_ROLE_USER";


create or replace function app_private.mark_op_failed(
  p_op_id uuid, p_reason text
) returns void as $$
  update app_public.publish_operation
  set status = 'failed', applied_at = now(), error_reason = p_reason, updated_at = now()
  where id = p_op_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.mark_op_failed(uuid, text) to ":DB_ROLE_USER";


create or replace function app_private.upsert_published_tree_for_document(
  p_document_id uuid
) returns void as $$
declare
  v_tree_row record;
begin
  for v_tree_row in
    select * from app_public.document_tree where document_id = p_document_id
  loop
    if v_tree_row.parent_id is not null then
      perform app_private.ensure_published_folder_ancestors(v_tree_row.id);
    end if;

    insert into app_public.published_tree
      (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path,
       name, type, node_type, icon, published_at, published_by)
    values
      (v_tree_row.id,
       v_tree_row.parent_id,
       v_tree_row.document_id,
       coalesce(
         (select path from app_public.published_tree where id = v_tree_row.parent_id),
         ''::ltree
       ) operator(public.||) replace(v_tree_row.id::text, '-', '_')::ltree,
       v_tree_row.slug,
       app_private.compose_published_slug_path(v_tree_row.parent_id, v_tree_row.slug, v_tree_row.node_type),
       v_tree_row.order_index,
       coalesce(
         (select sort_path from app_public.published_tree where id = v_tree_row.parent_id),
         ''
       ) || case when v_tree_row.parent_id is null then '' else '/' end || v_tree_row.order_index,
       v_tree_row.name, v_tree_row.type, v_tree_row.node_type, v_tree_row.icon,
       now(), app_public.current_user_id())
    on conflict (id) do update set
      parent_id = excluded.parent_id,
      document_id = excluded.document_id,
      path = excluded.path,
      slug = excluded.slug,
      slug_path = excluded.slug_path,
      order_index = excluded.order_index,
      sort_path = excluded.sort_path,
      name = excluded.name,
      type = excluded.type,
      node_type = excluded.node_type,
      icon = excluded.icon,
      published_at = excluded.published_at,
      published_by = excluded.published_by,
      updated_at = now();
    -- A changed slug moves the URLs of the page's published children too.
    perform app_private.recompute_published_subtree(v_tree_row.id);
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.upsert_published_tree_for_document(uuid) to ":DB_ROLE_USER";


create or replace function app_private.upsert_published_symbol_for_document(
  p_document_id uuid
) returns void as $$
  select app_private.upsert_published_symbol_node(st.id)
  from app_public.symbol_tree st
  where st.document_id = p_document_id;
$$ language sql volatile security definer set search_path = pg_catalog, public;


create or replace function app_private.apply_publish_content(
  p_op_id uuid
) returns void as $$
declare
  v_op        app_public.publish_operation;
  v_variant   app_public.document_variant;
  v_content   jsonb;
  v_metadata  jsonb;
  v_ref_kinds app_public.reference_kind[];
  v_ref_ids   uuid[];
  v_data      bytea;
  v_publisher text;
  v_skip_reason text;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation <> 'publish_content' then return; end if;

  begin
    select * into v_variant
    from app_public.document_variant
    where id = v_op.target_id
    for update;
    -- Skip rather than fail so the carry-on-failure trigger doesn't keep
    -- re-materialising the op into new drafts forever; a skipped op is the
    -- terminal state. A never-synced variant queues its own op on first sync.
    v_skip_reason := case
      when v_variant is null then 'superseded: target deleted by another publish'
      when v_variant.current_content is null then 'nothing to publish: variant never synced'
    end;
    if v_skip_reason is not null then
      update app_public.publish_operation
      set status = 'skipped', error_reason = v_skip_reason,
          applied_at = now(), updated_at = now()
      where id = v_op.id;
      return;
    end if;
    if v_op.expected_prior_state is not null and v_op.expected_prior_state
       is distinct from app_private.publish_content_fingerprint(v_op.tree, v_op.target_id) then
      perform app_private.mark_op_failed(v_op.id, 'Changed after the publish was submitted');
      return;
    end if;

    v_content  := v_variant.current_content;
    v_metadata := v_variant.current_metadata;
    v_data     := v_variant.data;

    v_publisher := app_private.publish_submitter(v_op.publish_id);

    update app_public.document_variant
    set published_data         = v_content,
        published_metadata     = v_metadata,
        published_at           = now(),
        published_by           = v_publisher,
        status                 = 'published'
    where id = v_variant.id;

    perform app_private.publish_variant_refs(v_variant.id);

    select coalesce(array_agg(r.kind), '{}'),
           coalesce(array_agg(coalesce(r.asset_id, r.document_id, r.item_id)), '{}')
    into v_ref_kinds, v_ref_ids
    from app_public.content_ref r
    where r.variant_id = v_variant.id and r.in_published;

    insert into app_public.document_publish_history
      (document_id, variant_id, publish_id, content, metadata, data, ref_kinds, ref_ids, action, created_by, published_by)
    values (v_variant.document_id, v_variant.id, v_op.publish_id, v_content, v_metadata, v_data, v_ref_kinds, v_ref_ids, 'publish', v_op.created_by, v_publisher);

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = v_publisher,
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed', error_reason = sqlerrm,
        applied_at = now(), updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_publish_content(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_unpublish(p_op_id uuid)
returns void as $$
declare
  v_op        app_public.publish_operation;
  v_variant   app_public.document_variant;
  v_publisher text;
begin
  select * into v_op from app_public.publish_operation where id = p_op_id;
  if v_op is null then return; end if;
  if v_op.status <> 'pending' then return; end if;
  if v_op.operation <> 'unpublish' then return; end if;

  begin
    select * into v_variant
    from app_public.document_variant
    where id = v_op.target_id
    for update;
    if v_variant is null then
      update app_public.publish_operation
      set status = 'skipped',
          error_reason = 'superseded: target deleted by another publish',
          applied_at = now(), updated_at = now()
      where id = v_op.id;
      return;
    end if;

    v_publisher := app_private.publish_submitter(v_op.publish_id);

    perform app_private.unpublish_variant_refs(v_variant.id);

    update app_public.document_variant
    set published_data         = null,
        published_metadata     = null,
        published_at           = null,
        published_by           = null,
        status                 = 'draft',
        updated_at             = now()
    where id = v_variant.id;

    if v_variant.published_data is not null then
      insert into app_public.document_publish_history
        (document_id, variant_id, publish_id, content, metadata, data, action, created_by, published_by)
      values (v_variant.document_id, v_variant.id, v_op.publish_id,
              null, null, null, 'unpublish', v_op.created_by, v_publisher);
    end if;

    update app_public.publish_operation
    set status = 'applied', applied_at = now(), applied_by = v_publisher,
        applied_via = app_private.publish_submitter_via(v_op.publish_id), updated_at = now()
    where id = v_op.id;
  exception when others then
    update app_public.publish_operation
    set status = 'failed', error_reason = sqlerrm,
        applied_at = now(), updated_at = now()
    where id = v_op.id;
  end;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

grant execute on function app_private.apply_unpublish(uuid) to ":DB_ROLE_USER";


create or replace function app_private.apply_publish_op(p_op_id uuid)
returns void as $$
declare
  v_operation app_public.publish_op_kind := (select operation from app_public.publish_operation where id = p_op_id);
begin
  case v_operation
    when 'publish_content' then perform app_private.apply_publish_content(p_op_id);
    when 'unpublish' then perform app_private.apply_unpublish(p_op_id);
    else perform app_private.apply_tree_op(p_op_id);
  end case;
  update app_public.publish_operation
  set status = 'failed', error_reason = 'Was not applied', applied_at = now(), updated_at = now()
  where id = p_op_id and status = 'pending';
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_publish_op(uuid) is 'Applies one pending document or symbol operation; an operation that fails or stays pending is marked failed.';

grant execute on function app_private.apply_publish_op(uuid) to ":DB_ROLE_USER";


-- Each op's exception block is a subtransaction, and a transaction with more than 64 of them
-- overflows the subxid cache, slowing every other session's snapshots: callers pass fewer ids.
-- 12k content ops: 23.7 s at one op per round trip and commit, 11.7 s in chunks of 50.
create or replace function app_private.apply_publish_ops(p_op_ids uuid[])
returns void as $$
declare
  v_id uuid;
begin
  foreach v_id in array p_op_ids loop
    perform app_private.apply_publish_op(v_id);
  end loop;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.apply_publish_ops(uuid[]) is 'Applies the given pending operations in order, in one transaction.';

grant execute on function app_private.apply_publish_ops(uuid[]) to ":DB_ROLE_USER";


create or replace function app_private.write_publish_audit(p_publish_id uuid)
returns uuid as $$
declare
  v_audit_id uuid := uuidv7();
  v_pub app_public.publish;
  v_existing_audit_id uuid;
begin
  -- Idempotent: if an audit row already exists for this publish (e.g. worker
  -- retried after a crash mid-write), reuse it instead of creating a second.
  select audit_id into v_existing_audit_id
  from app_public.audit_publish_detail
  where publish_id = p_publish_id;
  if v_existing_audit_id is not null then
    return v_existing_audit_id;
  end if;

  select * into v_pub from app_public.publish where id = p_publish_id;
  if v_pub.id is null then
    return null;
  end if;

  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id, client_id)
  values (v_audit_id,
          case when v_pub.status = 'failed' then 'PUBLISH_FAILED' else 'PUBLISH_APPLIED' end::app_public.audit_action,
          'publish', p_publish_id, app_private.publish_submitter(p_publish_id),
          app_private.publish_submitter_via(p_publish_id));

  insert into app_public.audit_publish_detail
    (audit_id, publish_id, comment, contributors,
     op_count, applied_count, failed_count, skipped_count,
     affected_docs, tree_changes)
  select v_audit_id, p_publish_id, v_pub.comment, v_pub.contributors,
         count(*),
         count(*) filter (where po.status = 'applied'),
         count(*) filter (where po.status = 'failed'),
         count(*) filter (where po.status = 'skipped'),
         coalesce(array_agg(distinct coalesce(v.document_id, po.target_id))
           filter (where op.detailed and (op.content or po.tree = 'document')), '{}'),
         jsonb_build_object(
           'add',            coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'add'), '[]'),
           'move',           coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'move'), '[]'),
           'renameSlug',     coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'rename_slug'), '[]'),
           'updateMetadata', coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'update_metadata'), '[]'),
           'delete',         coalesce(jsonb_agg(op.change order by po.id) filter (where op.detailed and po.operation = 'delete'), '[]'))
  from app_public.publish_operation po
  cross join lateral (
    select po.status = 'applied' and po.tree <> 'collection' as detailed,
           po.operation in ('publish_content', 'unpublish') as content,
           jsonb_strip_nulls(jsonb_build_object(
             'targetId', po.target_id, 'tree', po.tree,
             'newSlug', case when po.operation = 'rename_slug' then po.payload->>'new_slug' end)) as change
  ) op
  left join app_public.document_variant v on op.detailed and op.content and v.id = po.target_id
  where po.publish_id = p_publish_id
  on conflict (publish_id) where publish_id is not null do nothing;

  perform app_private.record_publish_changes(v_audit_id, p_publish_id);

  return v_audit_id;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_private.write_publish_audit(uuid) is 'Writes the audit row of a finished publish from its operations: counts, tree changes and one change row per variant and item that went live or offline.';

grant execute on function app_private.write_publish_audit(uuid) to ":DB_ROLE_USER";
