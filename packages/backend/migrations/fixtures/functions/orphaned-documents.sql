create or replace function app_public.orphaned_documents()
returns setof app_public.orphaned_document
language sql stable security definer as $$
  select * from (
    select d.id, d.deleted_at, app_private.baseline_variant_id(d.id),
           op.target_id,
           coalesce(op.expected_prior_state->>'name', op.payload->>'name'),
           coalesce((app_public.publish_operation_deleted_node(op)).slug_path, op.payload->>'slug'),
           op.tree,
           op.deleted_subtree_snapshot is not null,
           op.operation::text,
           op.id,
           op.created_by,
           coalesce(op.expected_prior_state->>'parent_id', op.payload->>'parent_id')::uuid
    from app_public.document d
    left join lateral (
      select *
      from app_public.publish_operation po
      where (
        (po.operation = 'delete' and po.expected_prior_state->>'document_id' = d.id::text)
        or (po.operation = 'add' and po.payload->>'document_id' = d.id::text)
      )
      order by (po.operation = 'delete') desc, po.created_at desc
      limit 1
    ) op on true
    where d.deleted_at is not null
      and app_public.has_permission('content_read')
      and not exists (
        select 1
        from app_public.audit_log l
        join app_public.audit_template_detail atd on atd.audit_id = l.id
        where l.action = 'TEMPLATE_DELETED' and atd.document_id = d.id
      )

    union all

    select d.id, d.deleted_at, app_private.baseline_variant_id(d.id),
           tpl.entity_id,
           tpl.name,
           tpl.slug_path,
           'template'::app_public.publish_tree_kind,
           false,
           'delete',
           tpl.audit_id,
           tpl.user_id,
           tpl.parent_id
    from app_public.document d
    join lateral (
      select l.id as audit_id, l.entity_id, l.user_id,
             atd.name, atd.slug_path, atd.parent_id
      from app_public.audit_log l
      join app_public.audit_template_detail atd on atd.audit_id = l.id
      where l.action = 'TEMPLATE_DELETED' and atd.document_id = d.id
      order by l.created_at desc
      limit 1
    ) tpl on true
    where d.deleted_at is not null
      and app_public.has_permission('content_read')
  ) orphans
  order by 6 nulls last, 1;
$$;

comment on function app_public.orphaned_documents() is 'Documents no longer referenced by any tree node, with their last-known identity. `nodeId` is the original tree-node id and the handle taken by the restore mutations. Document/symbol orphans come from publish operations; template orphans (which never publish) from the deletion audit log.';

grant execute on function app_public.orphaned_documents() to ":DB_ROLE_USER";
