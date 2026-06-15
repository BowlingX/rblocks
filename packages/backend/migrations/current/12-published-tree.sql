create table app_public.published_tree (
  id           uuid primary key not null,
  parent_id    uuid references app_public.published_tree(id) on delete cascade,
  document_id  uuid references app_public.document(id) on delete cascade,
  path         ltree not null,
  slug         text,
  slug_path    text,
  order_index  text not null default 'a0',
  sort_path    text not null default 'a0',
  name         text not null default '',
  type         text,
  node_type    app_public.document_tree_node_type not null default 'document',
  published_at timestamptz not null default now(),
  published_by text references app_auth."user"(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint published_tree_slug_format check (slug is null or slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'),
  constraint published_tree_shape_check check (
    (node_type = 'folder' and document_id is null and type is null and slug_path is null and slug is null) or
    (node_type = 'document' and document_id is not null and slug_path is not null and slug is not null)
  )
);

comment on table app_public.published_tree is 'Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here.';
comment on column app_public.published_tree.id is 'Matches the corresponding `document_tree.id` (1:1). Not a FK so the mirror can outlive the draft row in transient states.';
comment on column app_public.published_tree.slug_path is 'Folders are URL-transparent, so folder rows have null slug_path.';
comment on column app_public.published_tree.published_at is 'When this node was last applied to the mirror.';
comment on column app_public.published_tree.published_by is 'The user whose publish caused the last apply.';

create index published_tree_path_gist_idx on app_public.published_tree using gist (path);
create unique index published_tree_slug_path_unique
  on app_public.published_tree (slug_path)
  where slug_path is not null;
create index published_tree_parent_id_idx on app_public.published_tree (parent_id);
create index published_tree_document_id_idx on app_public.published_tree (document_id);
create index published_tree_parent_order_idx on app_public.published_tree (parent_id, order_index);
create index published_tree_sort_path_idx on app_public.published_tree (sort_path);
create unique index published_tree_document_id_unique
  on app_public.published_tree (document_id)
  where document_id is not null;

alter table app_public.published_tree enable row level security;

create policy published_tree_select on app_public.published_tree
  for select using (app_private.can_read_content());

grant select on app_public.published_tree to ":DB_ROLE_USER";

-- document_tree's SELECT policy lives here because it references published_tree
-- (created above). Editors (`content_read`) see the full draft tree; the
-- published-only service (`content_read_published` — cache-invalidation +
-- renderer) may read a draft node ONLY once it has a published_tree mirror, so
-- UNPUBLISHED drafts stay hidden from it while hydration of applied publishes
-- still resolves the touched (now-published) nodes.
create policy document_tree_select on app_public.document_tree
  for select using (
    app_public.has_permission('content_read')
    or (
      app_public.has_permission('content_read_published')
      and exists (
        select 1 from app_public.published_tree pt where pt.id = document_tree.id
      )
    )
  );


create or replace function app_public.resolve_published_path(
  p_url_path text
) returns app_public.published_tree
stable parallel safe strict
begin atomic
  select pt.*
  from app_public.published_tree pt
  where pt.slug_path = trim(both '/' from p_url_path);
end;

comment on function app_public.resolve_published_path(text) is 'Resolves a URL path against the live (published) tree. The public renderer (service role, content_read_published) uses this; draft reads use resolve_tree_path. Leading and trailing slashes are stripped; otherwise the input matches `slug_path` verbatim (URL-form text).';

grant execute on function app_public.resolve_published_path(text) to ":DB_ROLE_USER";


create or replace function app_public.published_tree_active_variant(
  p_row      app_public.published_tree,
  at         timestamptz default now(),
  variant_id uuid default null
) returns app_public.document_variant
language sql stable as $$
  select * from app_public.resolve_active_or_draft_variant(p_row.document_id, at, variant_id)
  where p_row.document_id is not null;
$$;

comment on function app_public.published_tree_active_variant(app_public.published_tree, timestamptz, uuid) is 'The variant for this published row''s document at a given moment. With `variantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches.';

grant execute on function app_public.published_tree_active_variant(app_public.published_tree, timestamptz, uuid) to ":DB_ROLE_USER";


create or replace function app_public.published_tree_breadcrumb(
  p_row app_public.published_tree
) returns setof app_public.published_tree
language sql stable as $$
  select pt.*
  from app_public.published_tree pt
  where pt.path operator(public.@>) p_row.path
  order by public.nlevel(pt.path);
$$;

comment on function app_public.published_tree_breadcrumb(app_public.published_tree) is 'Ancestor chain for this row, ordered root → self. Pages tag themselves with `pageCacheTag(slugPath)` for each entry so invalidating any ancestor''s slug cascades to every cached descendant.';

grant execute on function app_public.published_tree_breadcrumb(app_public.published_tree) to ":DB_ROLE_USER";
