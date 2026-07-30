create extension if not exists ltree;

--!include functions/tree-helpers.sql
--!include functions/graphql-subscription.sql

create type app_public.document_tree_node_type as enum ('folder', 'document');

create table app_public.document_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.document_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text,
  slug_path   text,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  type        text,
  node_type   app_public.document_tree_node_type not null default 'document',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  search_text tsvector generated always as (
    setweight(app_private.search_vector(name), 'A') ||
    setweight(app_private.search_vector(replace(slug_path, '/', ' ')), 'B')
  ) stored,

  constraint document_tree_slug_format check (slug is null or slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint document_tree_shape_check check (
    (node_type = 'folder' and document_id is null and type is null and slug_path is null and slug is null) or
    (node_type = 'document' and document_id is not null and slug_path is not null and slug is not null)
  )
);

comment on table app_public.document_tree is E'@interface mode:single type:node_type\n@type folder name:DocumentFolder\n@type document name:PageNode attributes:document_id slug_path\nA hierarchical page tree for organizing the site structure.';
comment on column app_public.document_tree.id is 'Unique identifier for the tree node.';
comment on column app_public.document_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.document_tree.document_id is 'Reference to the associated document. Required for document nodes, null for folders.';
comment on column app_public.document_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.document_tree.slug is 'URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.document_tree.slug_path is E'@behavior -insert -update\nSlug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated. Null for folder nodes.';
comment on column app_public.document_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.document_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.document_tree.name is 'Display name of the document. Empty string when unset; UI falls back to the slug.';
comment on column app_public.document_tree.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the node name and slug path. Server-side only.';
comment on column app_public.document_tree.type is 'Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured.';
comment on column app_public.document_tree.node_type is 'Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `documentId` and a `slugPath`.';
comment on column app_public.document_tree.created_by is 'User who created this node.';
comment on column app_public.document_tree.updated_by is 'User who last modified this node.';

create index document_tree_path_gist_idx on app_public.document_tree using gist (path);

create index document_tree_parent_id_idx on app_public.document_tree(parent_id);
create index document_tree_document_id_idx on app_public.document_tree(document_id);
create index document_tree_parent_order_idx on app_public.document_tree(parent_id, order_index);
create index document_tree_sort_path_idx on app_public.document_tree(sort_path);
create index document_tree_search_text_gin_idx
  on app_public.document_tree using gin (search_text);

create unique index document_tree_document_slug_unique_per_parent
  on app_public.document_tree (parent_id, slug)
  nulls not distinct
  where slug is not null;

create unique index document_tree_slug_path_unique
  on app_public.document_tree (slug_path)
  where slug_path is not null;

create unique index document_tree_folder_name_unique_per_parent
  on app_public.document_tree (parent_id, lower(name))
  nulls not distinct
  where node_type = 'folder';

create or replace function app_private.enforce_document_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.node_type = 'folder' and new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.document_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_document_tree_parent_shape on app_public.document_tree;
create trigger enforce_document_tree_parent_shape
  before insert or update of parent_id, node_type on app_public.document_tree
  for each row execute function app_private.enforce_document_tree_parent_shape();

alter table app_public.document_tree enable row level security;

-- NOTE: `document_tree_select` is created in 12-published-tree.sql — its policy
-- references `published_tree`, which doesn't exist yet at this point.
create policy document_tree_insert on app_public.document_tree
  for insert with check ((select app_public.has_permission('content_write')));

create policy document_tree_update on app_public.document_tree
  for update using ((select app_public.has_permission('content_write')));

create policy document_tree_delete on app_public.document_tree
  for delete using ((select app_public.has_permission('content_write')));

grant select, insert, update, delete on app_public.document_tree to ":DB_ROLE_USER";

--!include functions/document-tree-helpers.sql
--!include functions/document-tree.sql
--!include functions/document-orphan.sql

drop trigger if exists _500_mark_document_orphan on app_public.document_tree;
drop trigger if exists _500_clear_document_orphan on app_public.document_tree;
create trigger _500_mark_document_orphan
  after delete on app_public.document_tree
  for each row execute function app_private.mark_document_orphan_on_tree_delete();
create trigger _500_clear_document_orphan
  after insert on app_public.document_tree
  for each row execute function app_private.clear_document_orphan_on_tree_link();

drop trigger if exists _900_graphql_insert on app_public.document_tree;
drop trigger if exists _900_graphql_update on app_public.document_tree;
drop trigger if exists _900_graphql_delete on app_public.document_tree;
create trigger _900_graphql_insert
  after insert on app_public.document_tree
  for each row execute function app_private.tg__graphql_subscription('create', 'document_tree:all');
create trigger _900_graphql_update
  after update on app_public.document_tree
  for each row execute function app_private.tg__graphql_subscription('update', 'document_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.document_tree
  for each row execute function app_private.tg__graphql_subscription('delete', 'document_tree:all');
