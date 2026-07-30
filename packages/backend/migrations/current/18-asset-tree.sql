create type app_public.asset_tree_node_type as enum ('folder', 'asset');

create table app_public.asset_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.asset_tree(id) on delete cascade,
  asset_id    uuid references app_public.asset(id) on delete cascade,
  path        ltree not null,
  slug        text not null,
  slug_path   text not null,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  node_type   app_public.asset_tree_node_type not null default 'folder',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint asset_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint asset_tree_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint asset_tree_asset_check check (
    (node_type = 'folder' and asset_id is null) or
    (node_type = 'asset' and asset_id is not null)
  )
);

comment on table app_public.asset_tree is E'@interface mode:single type:node_type\n@type folder name:AssetFolder\n@type asset name:AssetNode attributes:asset_id\nA hierarchical tree for organizing media assets. Tree position is independent of the storage key.';
comment on column app_public.asset_tree.id is 'Unique identifier for the asset tree node.';
comment on column app_public.asset_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.asset_tree.asset_id is 'Reference to the asset. Required for asset nodes, null for folders.';
comment on column app_public.asset_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.asset_tree.slug is 'URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.asset_tree.slug_path is E'@behavior -insert -update\nSlug path for asset resolution (URL-form, `/`-separated).';
comment on column app_public.asset_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.asset_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.asset_tree.node_type is 'Node type discriminator: `folder` or `asset`.';
comment on column app_public.asset_tree.name is 'Display name of the asset or folder. Empty string when unset; UI falls back to the slug.';
comment on column app_public.asset_tree.created_by is 'User who created this node.';
comment on column app_public.asset_tree.updated_by is 'User who last modified this node.';

create index asset_tree_path_gist_idx on app_public.asset_tree using gist (path);
create unique index asset_tree_slug_path_unique on app_public.asset_tree (slug_path);
create index asset_tree_parent_id_idx on app_public.asset_tree(parent_id);
create index asset_tree_asset_id_idx on app_public.asset_tree(asset_id);
create index asset_tree_parent_order_idx on app_public.asset_tree(parent_id, order_index);
create index asset_tree_sort_path_idx on app_public.asset_tree(sort_path);
create index asset_tree_folder_sort_idx on app_public.asset_tree(sort_path) where node_type = 'folder';

alter table app_public.asset_tree enable row level security;

create policy asset_tree_select on app_public.asset_tree
  for select using ((select app_public.has_permission('asset_read')));

create policy asset_tree_insert on app_public.asset_tree
  for insert with check ((select app_public.has_permission('asset_write')));

create policy asset_tree_update on app_public.asset_tree
  for update using ((select app_public.has_permission('asset_write')));

create policy asset_tree_delete on app_public.asset_tree
  for delete using ((select app_public.has_permission('asset_write')));

grant select, insert, update, delete on app_public.asset_tree to ":DB_ROLE_USER";

create or replace function app_private.enforce_asset_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.asset_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Assets and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_asset_tree_parent_shape on app_public.asset_tree;
create trigger enforce_asset_tree_parent_shape
  before insert or update of parent_id on app_public.asset_tree
  for each row execute function app_private.enforce_asset_tree_parent_shape();

create or replace function app_private.mark_asset_orphan_on_tree_delete()
returns trigger security definer language plpgsql as $$
begin
  if OLD.asset_id is null then
    return OLD;
  end if;

  if exists (select 1 from app_public.asset_tree where asset_id = OLD.asset_id) then
    return OLD;
  end if;

  update app_public.asset
  set deleted_at = now(), updated_at = now()
  where id = OLD.asset_id and deleted_at is null;

  return OLD;
end;
$$;

comment on function app_private.mark_asset_orphan_on_tree_delete() is 'Soft-deletes an asset once its last tree node is removed. The retention worker purges soft-deleted assets together with their storage objects.';

create or replace function app_private.clear_asset_orphan_on_tree_link()
returns trigger security definer language plpgsql as $$
begin
  if NEW.asset_id is not null then
    update app_public.asset
    set deleted_at = null, updated_at = now()
    where id = NEW.asset_id and deleted_at is not null;
  end if;
  return NEW;
end;
$$;

comment on function app_private.clear_asset_orphan_on_tree_link() is 'Clears the soft-delete marker when an asset is linked back into the tree before the purge window elapses.';

drop trigger if exists _500_mark_asset_orphan on app_public.asset_tree;
drop trigger if exists _500_clear_asset_orphan on app_public.asset_tree;
create trigger _500_mark_asset_orphan
  after delete on app_public.asset_tree
  for each row execute function app_private.mark_asset_orphan_on_tree_delete();
create trigger _500_clear_asset_orphan
  after insert on app_public.asset_tree
  for each row execute function app_private.clear_asset_orphan_on_tree_link();

drop trigger if exists _900_graphql_insert on app_public.asset_tree;
drop trigger if exists _900_graphql_update on app_public.asset_tree;
drop trigger if exists _900_graphql_delete on app_public.asset_tree;
create trigger _900_graphql_insert
  after insert on app_public.asset_tree
  for each row execute function app_private.tg__graphql_subscription('create', 'asset_tree:all');
create trigger _900_graphql_update
  after update on app_public.asset_tree
  for each row execute function app_private.tg__graphql_subscription('update', 'asset_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.asset_tree
  for each row execute function app_private.tg__graphql_subscription('delete', 'asset_tree:all');

--!include functions/asset-tree.sql
--!include functions/assets.sql
