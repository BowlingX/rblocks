create table app_public.published_tree (
  id           uuid primary key not null,
  parent_id    uuid references app_public.published_tree(id) on delete cascade,
  document_id  uuid references app_public.document(id) on delete cascade,
  path         ltree not null,
  slug         text,
  slug_path    text,
  order_index  text collate "C" not null default 'a0',
  sort_path    text collate "C" not null default 'a0',
  name         text not null default '',
  type         text,
  node_type    app_public.document_tree_node_type not null default 'document',
  icon         text,
  published_at timestamptz not null default now(),
  published_by text references app_auth."user"(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint published_tree_slug_format check (slug is null or slug = '' or slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint published_tree_root_document check (slug <> '' or parent_id is null),
  -- Deferrable so one publish can swap or reuse paths; checked once after all its tree ops.
  constraint published_tree_slug_path_unique unique (slug_path) deferrable initially immediate,
  constraint published_tree_shape_check check (
    (node_type = 'folder' and document_id is null and type is null and slug_path is null and slug is null) or
    (node_type = 'document' and document_id is not null and slug_path is not null and slug is not null)
  )
);

comment on table app_public.published_tree is 'The live (published) tree structure. URL resolution reads from here.';
comment on column app_public.published_tree.id is 'Matches the `rowId` of the corresponding `DocumentTree` node (1:1).';
comment on column app_public.published_tree.slug_path is 'Folders are URL-transparent, so folder rows have a null `slugPath`.';
comment on column app_public.published_tree.published_at is 'When this node was last applied to the mirror.';
comment on column app_public.published_tree.published_by is 'The user whose publish caused the last apply.';

comment on constraint published_tree_slug_path_unique on app_public.published_tree is E'@behavior -single';

create index published_tree_path_gist_idx on app_public.published_tree using gist (path);
create index published_tree_parent_id_idx on app_public.published_tree (parent_id);
create index published_tree_parent_order_idx on app_public.published_tree (parent_id, order_index);
create index published_tree_sort_path_idx on app_public.published_tree (sort_path);
create unique index published_tree_document_id_unique on app_public.published_tree (document_id);

alter table app_public.published_tree enable row level security;

create policy published_tree_select on app_public.published_tree
  for select using ((select app_private.can_read_content()));

grant select on app_public.published_tree to ":DB_ROLE_USER";

-- Lives here because it references published_tree. content_read_published
-- (renderer, cache invalidation) may only see draft nodes that already have a
-- published mirror.
create policy document_tree_select on app_public.document_tree
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and exists (
        select 1 from app_public.published_tree pt where pt.id = document_tree.id
      )
    )
  );


create table app_public.published_symbol_tree (
  id           uuid primary key not null,
  parent_id    uuid references app_public.published_symbol_tree(id) on delete cascade,
  document_id  uuid references app_public.document(id) on delete cascade,
  slug         text not null,
  slug_path    text not null,
  order_index  text collate "C" not null default 'a0',
  name         text not null default '',
  node_type    app_public.symbol_tree_node_type not null default 'folder',
  icon         text,
  published_at timestamptz not null default now(),
  published_by text references app_auth."user"(id) on delete set null,
  updated_at   timestamptz not null default now(),

  -- Deferrable so one publish can swap or reuse paths; checked once after all its tree ops.
  constraint published_symbol_tree_slug_path_unique unique (slug_path) deferrable initially immediate,
  constraint published_symbol_tree_shape_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'symbol' and document_id is not null)
  )
);

comment on table app_public.published_symbol_tree is 'The live (published) symbol tree. Published symbol lookups by slug path read from here, so draft renames, moves and deletes take effect only once published.';
comment on column app_public.published_symbol_tree.id is 'Matches the `rowId` of the corresponding `SymbolTree` node (1:1).';
comment on column app_public.published_symbol_tree.slug_path is 'The live slug path, folder slugs included (e.g. `navigation/header`).';

comment on constraint published_symbol_tree_slug_path_unique on app_public.published_symbol_tree is E'@behavior -single';

create index published_symbol_tree_parent_id_idx on app_public.published_symbol_tree (parent_id);
create unique index published_symbol_tree_document_id_unique on app_public.published_symbol_tree (document_id);

alter table app_public.published_symbol_tree enable row level security;

create policy published_symbol_tree_select on app_public.published_symbol_tree
  for select using ((select app_private.can_read_content()));

grant select on app_public.published_symbol_tree to ":DB_ROLE_USER";

create policy symbol_tree_select on app_public.symbol_tree
  for select using (
    (select app_public.has_permission('content_read'))
    or (
      (select app_public.has_permission('content_read_published'))
      and exists (
        select 1 from app_public.published_symbol_tree pst where pst.id = symbol_tree.id
      )
    )
  );


--!include functions/published-tree.sql
