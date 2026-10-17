create or replace function app_private.audit_collection_items(
  p_action app_public.audit_action,
  p_ids uuid[]
) returns void
language sql volatile security definer set search_path = pg_catalog, public as $$
  with items as (
    select i.id, i.updated_by, c.name as collection_name, i.data ->> c.title_field as title
    from app_public.collection_item i
    join app_public.collection c on c.id = i.collection_id
    where i.id = any (p_ids)
  ),
  logged as (
    insert into app_public.audit_log (action, entity_type, entity_id, user_id)
    select p_action, 'collection_item', i.id, coalesce(app_public.current_user_id(), i.updated_by)
    from items i
    order by i.id
    returning id, entity_id
  )
  insert into app_public.audit_collection_item_detail (audit_id, collection_name, title)
  select logged.id, i.collection_name, i.title
  from logged
  join items i on i.id = logged.entity_id
$$;

comment on function app_private.audit_collection_items(app_public.audit_action, uuid[]) is 'Writes one collection item audit entry per item as the current user, or the item''s last editor when no user acts.';


create or replace function app_private.audit_collection_items_created() returns trigger
language plpgsql volatile as $$
begin
  perform app_private.audit_collection_items('COLLECTION_ITEM_CREATED', array(select id from inserted));
  return null;
end;
$$;

comment on function app_private.audit_collection_items_created() is 'Audits every item an insert statement added, an import of thousands in one pass.';
