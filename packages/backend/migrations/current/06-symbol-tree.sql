create table app_public.symbol_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.symbol_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text not null,
  slug_path   ltree not null,
  order_index text not null default 'a0',
  sort_path   text not null default 'a0',
  node_type   text not null default 'folder',
  metadata    jsonb not null default '{}',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint symbol_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint symbol_tree_slug_format check (slug ~ '^[a-z0-9][a-z0-9\-]*[a-z0-9]$' or length(slug) = 1),
  constraint symbol_tree_node_type_check check (node_type in ('folder', 'symbol')),
  constraint symbol_tree_document_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'symbol' and document_id is not null)
  )
);

comment on table app_public.symbol_tree is E'@interface mode:single type:node_type\n@type folder name:SymbolFolder\n@type symbol name:Symbol attributes:document_id\nA hierarchical tree for organizing reusable symbols.';
comment on column app_public.symbol_tree.id is 'Unique identifier for the symbol tree node.';
comment on column app_public.symbol_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.symbol_tree.document_id is 'Reference to the symbol document. Required for symbol nodes, null for folders.';
comment on column app_public.symbol_tree.path is E'@behavior -insert -update\nMaterialized path using node IDs for fast ancestor/descendant queries (ltree).';
comment on column app_public.symbol_tree.slug is 'URL-friendly identifier, unique among siblings (e.g. `header`).';
comment on column app_public.symbol_tree.slug_path is E'@behavior -insert -update\nMaterialized slug path for symbol resolution (e.g. `navigation.header`). Managed automatically by tree operations.';
comment on column app_public.symbol_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.symbol_tree.sort_path is E'@behavior -insert -update\nMaterialized depth-first sort key for stable tree ordering. Managed automatically by tree operations.';
comment on column app_public.symbol_tree.node_type is 'Node type discriminator: `folder` or `symbol`.';
comment on column app_public.symbol_tree.metadata is 'Arbitrary JSON metadata for the node.';
comment on column app_public.symbol_tree.created_by is 'User who created this node.';
comment on column app_public.symbol_tree.updated_by is 'User who last modified this node.';

create index symbol_tree_path_gist_idx on app_public.symbol_tree using gist (path);
create index symbol_tree_slug_path_gist_idx on app_public.symbol_tree using gist (slug_path);
create index symbol_tree_parent_id_idx on app_public.symbol_tree(parent_id);
create index symbol_tree_document_id_idx on app_public.symbol_tree(document_id);
create index symbol_tree_parent_order_idx on app_public.symbol_tree(parent_id, order_index);
create index symbol_tree_sort_path_idx on app_public.symbol_tree(sort_path);

alter table app_public.symbol_tree enable row level security;

create policy symbol_tree_select on app_public.symbol_tree
  for select using (true);

create policy symbol_tree_insert on app_public.symbol_tree
  for insert with check (app_public.is_authenticated());

create policy symbol_tree_update on app_public.symbol_tree
  for update using (app_public.is_authenticated());

create policy symbol_tree_delete on app_public.symbol_tree
  for delete using (app_public.is_authenticated());

grant select on app_public.symbol_tree to ":DB_ROLE_ANON";
grant select, insert, update, delete on app_public.symbol_tree to ":DB_ROLE_USER";

--!include functions/symbol-tree.sql
