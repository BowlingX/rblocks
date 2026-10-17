create or replace function app_public.collection_item_history_previous(h app_public.collection_item_history)
returns app_public.collection_item_history stable
begin atomic
  select p.* from app_public.collection_item_history p
  where p.item_id = h.item_id and p.action = 'publish' and (p.created_at, p.id) < (h.created_at, h.id)
  order by p.created_at desc, p.id desc limit 1;
end;

comment on function app_public.collection_item_history_previous(app_public.collection_item_history) is 'The publish entry of the same item right before this one, for comparing versions. Null for the first published version.';

grant execute on function app_public.collection_item_history_previous(app_public.collection_item_history) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_history_created_by_user(h app_public.collection_item_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.created_by;
end;

comment on function app_public.collection_item_history_created_by_user(app_public.collection_item_history) is 'The user who made the change this entry published. Null once the user is gone.';

grant execute on function app_public.collection_item_history_created_by_user(app_public.collection_item_history) to ":DB_ROLE_USER";


create or replace function app_public.collection_item_history_published_by_user(h app_public.collection_item_history)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up where up.id = h.published_by;
end;

comment on function app_public.collection_item_history_published_by_user(app_public.collection_item_history) is 'The user who submitted the publish. Null once the user is gone.';

grant execute on function app_public.collection_item_history_published_by_user(app_public.collection_item_history) to ":DB_ROLE_USER";


-- 25k-item publish: the collection pass took 10.2 s, 10.7 s with the history rows.
create or replace function app_private.record_collection_item_history(p_publish_id uuid, p_op_ids uuid[])
returns void
language sql volatile as $$
  insert into app_public.collection_item_history (item_id, publish_id, action, data, created_by, published_by)
  select i.id, p_publish_id,
         case po.operation when 'publish_content' then 'publish' else 'unpublish' end::app_public.publish_history_action,
         case po.operation when 'publish_content' then i.published_data end,
         po.created_by, po.applied_by
  from app_public.publish_operation po
  join app_public.collection_item i on i.id = po.target_id
  where po.id = any (p_op_ids)
  order by po.operation = 'publish_content', po.id
$$;

comment on function app_private.record_collection_item_history(uuid, uuid[]) is 'Adds a history entry for each applied operation `p_op_ids`, after the items went live or offline.';
