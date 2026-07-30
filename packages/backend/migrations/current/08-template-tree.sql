create type app_public.template_tree_node_type as enum ('folder', 'template');

create table app_public.template_tree (
  id          uuid primary key not null default uuidv7(),
  parent_id   uuid references app_public.template_tree(id) on delete cascade,
  document_id uuid references app_public.document(id) on delete set null,
  path        ltree not null,
  slug        text not null,
  slug_path   text not null,
  order_index text collate "C" not null default 'a0',
  sort_path   text collate "C" not null default 'a0',
  name        text not null default '',
  node_type   app_public.template_tree_node_type not null default 'folder',
  created_by  text references app_auth."user"(id) on delete set null,
  updated_by  text references app_auth."user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  search_text tsvector generated always as (
    setweight(app_private.search_vector(name), 'A') ||
    setweight(app_private.search_vector(replace(slug_path, '/', ' ')), 'B')
  ) stored,

  constraint template_tree_slug_unique_per_parent unique nulls not distinct (parent_id, slug),
  constraint template_tree_slug_format check (slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint template_tree_document_check check (
    (node_type = 'folder' and document_id is null) or
    (node_type = 'template' and document_id is not null)
  )
);

comment on table app_public.template_tree is E'@interface mode:single type:node_type\n@type folder name:TemplateFolder\n@type template name:Template attributes:document_id\nA hierarchical tree for organizing page templates.';
comment on column app_public.template_tree.id is 'Unique identifier for the template tree node.';
comment on column app_public.template_tree.parent_id is 'Reference to the parent node. Null for root-level nodes.';
comment on column app_public.template_tree.document_id is 'Reference to the template document. Required for template nodes, null for folders.';
comment on column app_public.template_tree.path is E'@behavior -insert -update\nHierarchical path identifier for tree traversal.';
comment on column app_public.template_tree.slug is 'URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric).';
comment on column app_public.template_tree.slug_path is E'@behavior -insert -update\nSlug path for template resolution (URL-form, `/`-separated).';
comment on column app_public.template_tree.order_index is 'Fractional index string for sibling ordering, computed client-side.';
comment on column app_public.template_tree.sort_path is E'@behavior -insert -update\nSort key for stable tree ordering.';
comment on column app_public.template_tree.node_type is 'Node type discriminator: `folder` or `template`.';
comment on column app_public.template_tree.name is 'Display name of the template or folder. Empty string when unset; UI falls back to the slug.';
comment on column app_public.template_tree.search_text is E'@behavior -attribute:select -attribute:filterBy -attribute:orderBy\nSearch vector over the node name and slug path. Server-side only.';
comment on column app_public.template_tree.created_by is 'User who created this node.';
comment on column app_public.template_tree.updated_by is 'User who last modified this node.';

create index template_tree_path_gist_idx on app_public.template_tree using gist (path);
create unique index template_tree_slug_path_unique on app_public.template_tree (slug_path);
create index template_tree_parent_id_idx on app_public.template_tree(parent_id);
create index template_tree_document_id_idx on app_public.template_tree(document_id);
create index template_tree_parent_order_idx on app_public.template_tree(parent_id, order_index);
create index template_tree_sort_path_idx on app_public.template_tree(sort_path);
create index template_tree_search_text_gin_idx
  on app_public.template_tree using gin (search_text);

alter table app_public.template_tree enable row level security;

create policy template_tree_select on app_public.template_tree
  for select using ((select app_public.has_permission('content_read')));

create policy template_tree_insert on app_public.template_tree
  for insert with check ((select app_public.has_permission('content_write')));

create policy template_tree_update on app_public.template_tree
  for update using ((select app_public.has_permission('content_write')));

create policy template_tree_delete on app_public.template_tree
  for delete using ((select app_public.has_permission('content_write')));

grant select, insert, update, delete on app_public.template_tree to ":DB_ROLE_USER";

create or replace function app_private.enforce_template_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.template_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Templates and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists enforce_template_tree_parent_shape on app_public.template_tree;
create trigger enforce_template_tree_parent_shape
  before insert or update of parent_id on app_public.template_tree
  for each row execute function app_private.enforce_template_tree_parent_shape();

--!include functions/template-tree.sql

drop trigger if exists _500_mark_document_orphan on app_public.template_tree;
drop trigger if exists _500_clear_document_orphan on app_public.template_tree;
create trigger _500_mark_document_orphan
  after delete on app_public.template_tree
  for each row execute function app_private.mark_document_orphan_on_tree_delete();
create trigger _500_clear_document_orphan
  after insert on app_public.template_tree
  for each row execute function app_private.clear_document_orphan_on_tree_link();

drop trigger if exists _900_graphql_insert on app_public.template_tree;
drop trigger if exists _900_graphql_update on app_public.template_tree;
drop trigger if exists _900_graphql_delete on app_public.template_tree;
create trigger _900_graphql_insert
  after insert on app_public.template_tree
  for each row execute function app_private.tg__graphql_subscription('create', 'template_tree:all');
create trigger _900_graphql_update
  after update on app_public.template_tree
  for each row execute function app_private.tg__graphql_subscription('update', 'template_tree:all');
create trigger _900_graphql_delete
  after delete on app_public.template_tree
  for each row execute function app_private.tg__graphql_subscription('delete', 'template_tree:all');
