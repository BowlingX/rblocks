create view app_private.document_node with (security_invoker = true) as
  select true as live, t.id, t.parent_id, t.document_id, t.path, t.slug_path, t.order_index, t.sort_path,
         t.name, t.type, t.node_type
  from app_public.published_tree t
  union all
  select false, t.id, t.parent_id, t.document_id, t.path, t.slug_path, t.order_index, t.sort_path,
         t.name, t.type, t.node_type
  from app_public.document_tree t;

comment on view app_private.document_node is 'Nodes of the live (`live`) and the draft page tree in one relation. Filtering on `live` prunes the other branch, so per-tree indexes stay in use.';

grant select on app_private.document_node to ":DB_ROLE_USER";

-- `$name` pages walk these instead of sorting every page (57k pages: 90 ms to 1.4 ms).
create index published_tree_name_idx on app_public.published_tree (name, document_id) where node_type = 'document';
create index document_tree_name_idx on app_public.document_tree (name, document_id) where node_type = 'document';


create type app_public.document_item_variant as (
  id           uuid,
  display_name text,
  start_at     timestamptz,
  end_at       timestamptz
);

comment on type app_public.document_item_variant is 'The variant a document item shows.';
comment on column app_public.document_item_variant.id is E'@notNull';
comment on column app_public.document_item_variant.display_name is E'@notNull';
comment on column app_public.document_item_variant.start_at is 'When its window opens. Null for always.';
comment on column app_public.document_item_variant.end_at is 'When its window closes. Null for never.';


create type app_public.document_item as (
  id           uuid,
  type         text,
  name         text,
  slug_path    text,
  tree_path    uuid[],
  parent_id    uuid,
  variant      app_public.document_item_variant,
  status       app_public.document_status,
  data         jsonb,
  published_at timestamptz,
  created_at   timestamptz,
  updated_at   timestamptz,
  live         boolean,
  context      app_public.document_variant_context,
  fields       text[]
);

comment on type app_public.document_item is 'A page as document reads list it: its place in the page tree and the variant the read shows, with that variant''s meta fields.';
comment on column app_public.document_item.id is E'@notNull\nThe document id, as page links store it.';
comment on column app_public.document_item.type is 'The document type. Null when no document type registry is configured.';
comment on column app_public.document_item.name is E'@notNull';
comment on column app_public.document_item.slug_path is E'@notNull\nSlugs from the top down to the page joined by `/`, e.g. `about/team`; empty for the homepage.';
comment on column app_public.document_item.tree_path is E'@notNull\nDocument ids from the topmost page down to this one; folders are skipped.';
comment on column app_public.document_item.parent_id is 'The nearest page above. Null at the top level; folders are skipped.';
comment on column app_public.document_item.variant is E'@notNull';
comment on column app_public.document_item.status is E'@notNull\nThe status of the variant shown.';
comment on column app_public.document_item.data is 'The meta fields of the variant shown, live or draft, narrowed to the fields the read names. Null before the variant''s first save.';
comment on column app_public.document_item.published_at is 'When the variant shown was last published. Null for never-published drafts.';
comment on column app_public.document_item.created_at is E'@notNull\nWhen the document was created.';
comment on column app_public.document_item.updated_at is E'@notNull\nThe last draft write of the variant shown.';
comment on column app_public.document_item.live is E'@behavior -attribute:select';
comment on column app_public.document_item.context is E'@behavior -attribute:select';
comment on column app_public.document_item.fields is E'@behavior -attribute:select';

--!include functions/document-reads.sql
