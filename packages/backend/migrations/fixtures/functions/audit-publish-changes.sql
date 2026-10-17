create or replace function app_public.audit_publish_detail_changes(
  d app_public.audit_publish_detail,
  p_search text default null,
  p_target_id uuid default null
)
returns setof app_public.audit_publish_change
language sql stable as $$
  select c.* from app_public.audit_publish_change c
  where c.audit_id = d.audit_id
    and (p_search is null or strpos(lower(c.label), lower(p_search)) > 0)
    and (p_target_id is null or p_target_id in (c.variant_id, c.item_id, c.document_id))
  order by c.label, c.id
$$;

comment on function app_public.audit_publish_detail_changes(app_public.audit_publish_detail, text, uuid) is 'The content changes of this publish ordered by label, optionally only those whose label contains `p_search` (case-insensitive) or that concern the variant, document or item `p_target_id`.';

grant execute on function app_public.audit_publish_detail_changes(app_public.audit_publish_detail, text, uuid) to ":DB_ROLE_USER";


-- Driven by one scan of the publish's history rows; item ops join through the unique
-- (publish_id, tree, target_id) key. Right after a site-wide publish the statistics still
-- show its ops pending, and a join on (publish_id, status) went quadratic (11 s).
-- 47k-op publish: audit 0.8 s with 37k change rows and a 587 kB detail row; inline diffs took 2.6 s and 41 MB.
create or replace function app_private.record_publish_changes(p_audit_id uuid, p_publish_id uuid)
returns void
language sql volatile as $$
  -- Nodes this publish deleted are gone from every tree; their ops keep the last name.
  with deleted as materialized (
    select distinct on (po.expected_prior_state ->> 'document_id')
           (po.expected_prior_state ->> 'document_id')::uuid as document_id,
           po.expected_prior_state ->> 'name' as name
    from app_public.publish_operation po
    where po.publish_id = p_publish_id and po.tree <> 'collection' and po.operation = 'delete'
      and po.expected_prior_state ? 'document_id'
    order by po.expected_prior_state ->> 'document_id', po.id desc
  )
  insert into app_public.audit_publish_change
    (audit_id, operation, label, document_id, variant_id, variant_name, before_document_history_id, after_document_history_id)
  select p_audit_id,
         case h.action when 'publish' then 'publish_content' else 'unpublish' end::app_public.publish_op_kind,
         coalesce(dt.name, st.name, pt.name, pst.name, deleted.name),
         h.document_id, h.variant_id, v.display_name, prev.id, h.id
  from (
    select distinct on (h.variant_id) h.id, h.document_id, h.variant_id, h.created_at, h.action
    from app_public.document_publish_history h
    where h.publish_id = p_publish_id and h.variant_id is not null
    order by h.variant_id, h.created_at desc, h.id desc
  ) h
  left join lateral (
    select p.id from app_public.document_publish_history p
    where p.variant_id = h.variant_id and (p.created_at, p.id) < (h.created_at, h.id)
    order by p.created_at desc, p.id desc limit 1
  ) prev on true
  left join app_public.document_variant v on v.id = h.variant_id
  left join app_public.document_tree dt on dt.document_id = h.document_id
  left join app_public.symbol_tree st on st.document_id = h.document_id
  left join app_public.published_tree pt on pt.document_id = h.document_id
  left join app_public.published_symbol_tree pst on pst.document_id = h.document_id
  left join deleted on deleted.document_id = h.document_id;

  insert into app_public.audit_publish_change
    (audit_id, operation, label, item_id, collection_name, before_item_history_id, after_item_history_id)
  select p_audit_id, po.operation, po.payload ->> 'title', h.item_id, po.payload ->> 'collection', prev.id, h.id
  from (
    select distinct on (h.item_id) h.id, h.item_id, h.created_at
    from app_public.collection_item_history h
    where h.publish_id = p_publish_id
    order by h.item_id, h.created_at desc, h.id desc
  ) h
  join app_public.publish_operation po
    on po.publish_id = p_publish_id and po.tree = 'collection' and po.target_id = h.item_id and po.status = 'applied'
  left join lateral (
    select p.id from app_public.collection_item_history p
    where p.item_id = h.item_id and (p.created_at, p.id) < (h.created_at, h.id)
    order by p.created_at desc, p.id desc limit 1
  ) prev on true;
$$;

comment on function app_private.record_publish_changes(uuid, uuid) is 'Writes one change row per variant and item the publish took live or offline, pointing at the history entries around it.';
