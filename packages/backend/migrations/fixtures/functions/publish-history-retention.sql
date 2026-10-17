create or replace function app_private.prune_document_publish_history(p_keep_recent integer, p_keep_monthly_days integer)
returns bigint
language sql volatile as $$
  with ranked as (
    select id, document_id, variant_id, created_at,
           row_number() over (partition by document_id order by created_at desc, id desc) as recency_rank
    from app_public.document_publish_history
  ),
  month_keep as (
    select distinct on (document_id, date_trunc('month', created_at)) id
    from ranked
    where recency_rank > p_keep_recent and created_at > now() - make_interval(days => p_keep_monthly_days)
    order by document_id, date_trunc('month', created_at), recency_rank
  ),
  deleted as (
    delete from app_public.document_publish_history h
    using ranked r
    where h.id = r.id and r.recency_rank > p_keep_recent
      and (r.variant_id is null or exists (
        select 1 from app_public.document_publish_history n
        where n.variant_id = r.variant_id and (n.created_at, n.id) > (r.created_at, r.id)))
      and r.id not in (select id from month_keep)
      and r.id not in (select history_id from app_private.pending_content_restore)
      and not exists (select 1 from app_public.audit_publish_change c where c.before_document_history_id = r.id)
      and not exists (select 1 from app_public.audit_publish_change c where c.after_document_history_id = r.id)
    returning 1
  )
  select count(*) from deleted
$$;

comment on function app_private.prune_document_publish_history(integer, integer) is 'Deletes document history beyond the `p_keep_recent` newest entries per document, keeping the newest entry of every variant (the next publish compares against it), one entry per month for `p_keep_monthly_days`, every snapshot a pending content restore still needs and every entry a publish audit points at. Returns how many entries it deleted.';


create or replace function app_private.prune_collection_item_history(p_keep_recent integer, p_keep_monthly_days integer)
returns bigint
language sql volatile as $$
  with ranked as (
    select id, item_id, created_at,
           row_number() over (partition by item_id order by created_at desc, id desc) as recency_rank
    from app_public.collection_item_history
  ),
  month_keep as (
    select distinct on (item_id, date_trunc('month', created_at)) id
    from ranked
    where recency_rank > p_keep_recent and created_at > now() - make_interval(days => p_keep_monthly_days)
    order by item_id, date_trunc('month', created_at), recency_rank
  ),
  deleted as (
    delete from app_public.collection_item_history h
    using ranked r
    where h.id = r.id and r.recency_rank > p_keep_recent
      and r.id not in (select id from month_keep)
      and not exists (select 1 from app_public.audit_publish_change c where c.before_item_history_id = r.id)
      and not exists (select 1 from app_public.audit_publish_change c where c.after_item_history_id = r.id)
    returning 1
  )
  select count(*) from deleted
$$;

comment on function app_private.prune_collection_item_history(integer, integer) is 'Deletes item history beyond the `p_keep_recent` newest entries per item, keeping one entry per month for `p_keep_monthly_days` and every entry a publish audit points at. Returns how many entries it deleted.';
