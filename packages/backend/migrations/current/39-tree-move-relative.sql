create type app_public.tree_position as enum ('before', 'after', 'inside');

comment on type app_public.tree_position is 'Where a moved node goes relative to its target: right `before` or `after` it among its siblings, or `inside` it as its last child.';

--!include functions/tree-move-relative.sql
