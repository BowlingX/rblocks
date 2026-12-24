drop function if exists app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid);
drop function if exists app_public.create_template_with_document(uuid, bytea, text, text, text, uuid);

--!include functions/document-create.sql
--!include functions/document-tree.sql
--!include functions/symbol-tree.sql
--!include functions/template-tree.sql

drop function if exists app_public.check_tree_slug(app_public.tree_kind, text, uuid, uuid);
drop type if exists app_public.tree_slug_check;
drop type if exists app_public.tree_slug_problem;

create type app_public.tree_slug_problem as enum (
  'INVALID_SLUG', 'SLUG_CONFLICT', 'HOMEPAGE_NESTING', 'HOMEPAGE_TAKEN', 'TREE_PARENT_MISSING'
);

comment on type app_public.tree_slug_problem is 'Why a slug cannot be used: the error code creating or renaming the node would answer with.';

create type app_public.tree_slug_check as (
  slug_path text,
  problem app_public.tree_slug_problem,
  holder_id uuid,
  holder_name text
);

comment on type app_public.tree_slug_check is 'The answer to a slug check.';
comment on column app_public.tree_slug_check.slug_path is 'The full path the node would get, an empty string for the homepage. Null for a missing parent and a nested homepage.';
comment on column app_public.tree_slug_check.problem is 'Null when the slug is free.';
comment on column app_public.tree_slug_check.holder_id is 'The node that holds the path already; null unless the problem is `SLUG_CONFLICT` or `HOMEPAGE_TAKEN`.';

--!include functions/tree-slug-check.sql
