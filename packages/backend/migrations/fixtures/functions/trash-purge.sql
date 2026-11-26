create or replace function app_private.enqueue_object_deletion(p_keys text[]) returns void
language plpgsql volatile as $$
begin
  perform graphile_worker.add_job(
    'deleteAssetObjects',
    json_build_object('keys', chunk.keys),
    max_attempts => 10
  )
  from (
    select json_agg(k.key) as keys
    from unnest(p_keys) with ordinality as k(key, n)
    group by (k.n - 1) / 1000
  ) chunk;
end;
$$;

comment on function app_private.enqueue_object_deletion(text[]) is 'Queues the removal of storage objects, 1000 keys per job. Runs in the transaction that deletes their rows, so a crash cannot separate the two.';


create or replace function app_private.asset_upload_settled(a app_public.asset) returns boolean
language sql stable as $$
  select a.state in ('ready', 'failed', 'expired')
     and (app_public.asset_replacement_upload(a)).id is null
$$;

comment on function app_private.asset_upload_settled(app_public.asset) is 'False while the upload of the asset''s file, or of a file replacing it, is still running. Such an asset cannot be purged yet.';


-- Locking the victims re-checks deleted_at, so an asset re-linked by a racing restore is kept.
create or replace function app_private.purge_assets(
  p_asset_ids uuid[] default null,
  p_deleted_before timestamptz default null
) returns integer
language plpgsql volatile as $$
declare
  v_ids uuid[];
  v_keys text[];
begin
  if p_asset_ids is null and p_deleted_before is null then
    raise exception 'purge_assets needs asset ids or a deletion cutoff';
  end if;

  select array_agg(victim.id) into v_ids
  from (
    select a.id
    from app_public.asset a
    where a.deleted_at is not null
      and app_private.asset_upload_settled(a)
      and (p_asset_ids is null or a.id = any(p_asset_ids))
      and (p_deleted_before is null or a.deleted_at < p_deleted_before)
    for update
  ) victim;

  select array_agg(key) into v_keys from app_private.asset_storage_keys(v_ids) key;
  delete from app_public.asset where id = any(v_ids);

  perform app_private.enqueue_object_deletion(v_keys);
  return coalesce(cardinality(v_ids), 0);
end;
$$;

comment on function app_private.purge_assets(uuid[], timestamptz) is 'Removes soft-deleted assets whose upload pipeline has settled, limited to the given ids and/or to those deleted before the cutoff, with their versions and replacement uploads, and queues the removal of every storage object they held. An asset whose replacement is still in flight waits for a later run. Returns the number of assets removed.';


create or replace function app_private.trash_closure(
  p_tree app_public.tree_kind,
  p_node_id uuid
) returns table (node_id uuid, src jsonb, listed boolean)
language sql stable security definer as $$
  with recursive trash as (
    select s.target_id, s.src,
           row_number() over (
             partition by coalesce(nullif(s.src->>'asset_id', ''), nullif(s.src->>'document_id', ''), s.target_id::text)
             order by s.deleted_at desc, s.op_id desc
           ) = 1 as listed
    from app_private.deleted_node_sources(array[p_tree]) s
  ), closure as (
    select t.target_id from trash t where t.target_id = p_node_id
    union
    select c.target_id from trash c
    join closure p on nullif(c.src->>'parent_id', '')::uuid = p.target_id
  )
  select t.target_id, t.src, t.listed from trash t
  where p_node_id is null or t.target_id in (select c.target_id from closure c)
$$;

comment on function app_private.trash_closure(app_public.tree_kind, uuid) is 'A trashed node with every trashed node below it, whenever each was deleted; the whole trash of the tree for a null node. `listed` is false for a node whose asset or document was deleted again later under another node, which is where the trash lists it. Empty when the node is not in the trash.';


create or replace function app_private.purge_asset_trash(p_node_id uuid) returns integer
language plpgsql volatile security definer as $$
declare
  v_actor text := app_private.actor_user_id();
  v_nodes integer;
  v_held integer;
  v_assets uuid[];
begin
  perform app_private.assert_permission('asset_write');
  -- Restores share this lock, so none runs between reading the trash and purging it.
  perform app_private.lock_tree('app_public.asset_tree');

  with recursive closure as materialized (
    select c.node_id, c.src, c.listed, a.id as asset_id, a.original_filename,
           nullif(c.src->>'parent_id', '')::uuid as parent_id,
           c.listed and a.id is not null and not app_private.asset_upload_settled(a) as held
    from app_private.trash_closure('asset', p_node_id) c
    left join app_public.asset a on a.id = nullif(c.src->>'asset_id', '')::uuid
    -- The trash holds folders and assets that are still soft-deleted.
    where c.src->>'node_type' = 'folder' or a.deleted_at is not null
  ), kept as (
    select c.node_id, c.parent_id from closure c where c.held
    union
    select p.node_id, p.parent_id from closure p join kept k on k.parent_id = p.node_id
  ), purged as materialized (
    select c.* from closure c where c.node_id not in (select k.node_id from kept k)
  ), tombstones as (
    insert into app_private.purged_tree_node (tree, node_id, purged_by)
    select 'asset', p.node_id, v_actor from purged p
  ), logged as (
    insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
    select uuidv7(), 'ASSET_PURGED', 'asset', p.node_id, v_actor from purged p
    returning id, entity_id
  ), detailed as (
    insert into app_public.audit_asset_detail
      (audit_id, slug, slug_path, parent_id, node_type, asset_id, name, order_index)
    select l.id, p.src->>'slug', p.src->>'slug_path', p.parent_id,
           p.src->>'node_type', p.asset_id,
           coalesce(nullif(p.src->>'name', ''), p.original_filename), p.src->>'order_index'
    from logged l
    join purged p on p.node_id = l.entity_id
  )
  select (select count(*) from closure),
         (select count(*) from closure c where c.held),
         (select array_agg(p.asset_id) filter (where p.listed and p.asset_id is not null) from purged p)
  into v_nodes, v_held, v_assets;

  if v_nodes = 0 and p_node_id is not null then
    raise exception 'Node % is not in the trash', p_node_id using errcode = 'no_data_found';
  end if;
  if v_held > 0 and p_node_id is not null then
    raise exception 'An upload for an asset below node % is still running', p_node_id
      using errcode = 'BL028';
  end if;

  return app_private.purge_assets(coalesce(v_assets, '{}'));
end;
$$;

comment on function app_private.purge_asset_trash(uuid) is 'Deletes a trashed asset node with everything trashed below it, or the whole asset trash for a null node: the nodes leave the trash for good and an asset is deleted when the trash lists it under one of them. An asset whose upload or replacement is still running cannot be deleted yet: a single node then fails with `BL028` and nothing is deleted, while emptying the trash keeps that asset and the folders above it. Returns the number of assets deleted.';


create or replace function app_public.purge_deleted_asset_node(p_node_id uuid) returns integer
language sql volatile strict security definer as $$
  select app_private.purge_asset_trash(p_node_id)
$$;

comment on function app_public.purge_deleted_asset_node(uuid) is 'Deletes a trashed asset or folder permanently, together with everything in the trash below it. `nodeId` is the trash entry''s node id. The files are removed from storage and cannot be restored; content that still references them loses the asset. Fails with `BL028` while the upload of one of these assets, or of a file replacing it, is still running. Returns the number of assets deleted. Requires `asset_write`.';

grant execute on function app_public.purge_deleted_asset_node(uuid) to ":DB_ROLE_USER";


create or replace function app_public.empty_asset_trash() returns integer
language sql volatile security definer as $$
  select app_private.purge_asset_trash(null)
$$;

comment on function app_public.empty_asset_trash() is 'Deletes every asset and folder in the asset trash permanently. The files are removed from storage and cannot be restored; content that still references them loses the asset. An asset whose upload, or the upload of a file replacing it, is still running stays in the trash with the folders above it. Returns the number of assets deleted. Requires `asset_write`.';

grant execute on function app_public.empty_asset_trash() to ":DB_ROLE_USER";
