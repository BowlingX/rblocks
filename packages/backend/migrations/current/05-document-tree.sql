create extension if not exists ltree;

--!include functions/tree-helpers.sql

create table app_public.document_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.document_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text not null,
  slug_path   ltree not null,
  order_index text not null default 'a0',
  sort_path   text not null default 'a0',
  metadata    jsonb not null default '{}',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint document_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint document_tree_slug_format check (slug ~ '^[a-z0-9][a-z0-9\-]*[a-z0-9]$' or length(slug) = 1)
);

comment on table app_public.document_tree is 'A hierarchical page tree for organizing the site structure.';
comment on column app_public.document_tree.id is 'Unique identifier for the tree node.';
comment on column app_public.document_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.document_tree.document_id is 'Optional reference to an associated document.';
comment on column app_public.document_tree.path is E'@behavior -insert -update\nMaterialized path using node IDs for fast ancestor/descendant queries (ltree).';
comment on column app_public.document_tree.slug is 'URL-friendly identifier, unique among siblings (e.g. `about-us`).';
comment on column app_public.document_tree.slug_path is E'@behavior -insert -update\nMaterialized slug path for URL resolution (e.g. `products.about_us`). Managed automatically by tree operations.';
comment on column app_public.document_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.document_tree.sort_path is E'@behavior -insert -update\nMaterialized depth-first sort key for stable tree ordering. Managed automatically by tree operations.';
comment on column app_public.document_tree.metadata is 'Arbitrary JSON metadata for the node.';
comment on column app_public.document_tree.created_by is 'User who created this node.';
comment on column app_public.document_tree.updated_by is 'User who last modified this node.';

create index document_tree_path_gist_idx on app_public.document_tree using gist (path);
create index document_tree_slug_path_gist_idx on app_public.document_tree using gist (slug_path);
create index document_tree_parent_id_idx on app_public.document_tree(parent_id);
create index document_tree_document_id_idx on app_public.document_tree(document_id);
create index document_tree_parent_order_idx on app_public.document_tree(parent_id, order_index);
create index document_tree_sort_path_idx on app_public.document_tree(sort_path);

alter table app_public.document_tree enable row level security;

create policy document_tree_select on app_public.document_tree
  for select using (true);

create policy document_tree_insert on app_public.document_tree
  for insert with check (app_public.is_authenticated());

create policy document_tree_update on app_public.document_tree
  for update using (app_public.is_authenticated());

create policy document_tree_delete on app_public.document_tree
  for delete using (app_public.is_authenticated());

grant select on app_public.document_tree to ":DB_ROLE_ANON";
grant select, insert, update, delete on app_public.document_tree to ":DB_ROLE_USER";

--!include functions/document-tree.sql
