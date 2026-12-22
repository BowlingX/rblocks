create or replace view app_private.content_tree_node with (security_invoker = true) as
  select 'document'::app_public.tree_kind as tree, t.id, t.path, t.document_id,
         t.name, t.slug, t.slug_path, t.node_type::text as node_type
  from app_public.document_tree t
  union all
  select 'symbol', t.id, t.path, t.document_id, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.symbol_tree t
  union all
  select 'template', t.id, t.path, t.document_id, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.template_tree t
  union all
  select 'asset', t.id, t.path, null, t.name, t.slug, t.slug_path, t.node_type::text
  from app_public.asset_tree t;

comment on view app_private.content_tree_node is 'Every tree node of the four trees in one relation. Filtering on `tree` prunes the other branches, so per-tree indexes stay in use.';

grant select on app_private.content_tree_node to ":DB_ROLE_USER";

create or replace view app_public.document_location with (security_invoker = true) as
  select distinct on (n.document_id) n.document_id, n.tree, n.id as node_row_id, n.name, n.slug_path
  from app_private.content_tree_node n
  where n.document_id is not null
  order by n.document_id, n.tree, n.id;

comment on view app_public.document_location is E'@unique document_id|@behavior -single\n@foreignKey (document_id) references app_public.document (id)|@foreignFieldName location\n@behavior -query:resource:list -query:resource:connection -insert -update -delete\nWhere a document lives: its tree and the node that holds it, pages before symbols before templates. Null for a document no tree node holds, e.g. one in the trash.';
comment on column app_public.document_location.document_id is E'@notNull';
comment on column app_public.document_location.tree is E'@notNull\nThe tree holding the document: `document` for pages, `symbol` or `template`.';
comment on column app_public.document_location.name is E'@notNull';
comment on column app_public.document_location.node_row_id is E'@notNull\nRow id of the tree node, as used in editor URLs.';
comment on column app_public.document_location.slug_path is 'Slug path of the node. Null for page nodes without a slug.';

grant select on app_public.document_location to ":DB_ROLE_USER";
