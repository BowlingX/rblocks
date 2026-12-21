create or replace function app_private.announce_cache_change(
  p_topic text,
  p_event text,
  p_subject_id uuid default null,
  p_items uuid[] default null
) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
begin
  perform pg_notify(p_topic, json_strip_nulls(json_build_object(
    'event', p_event,
    'id', p_subject_id,
    'items', p_items
  ))::text);
  if p_event <> 'draft' then
    insert into app_public.cache_change (topic, event, subject_id, items)
    values (p_topic, p_event, p_subject_id, p_items);
  end if;
end;
$$;

comment on function app_private.announce_cache_change(text, text, uuid, uuid[]) is 'Announces a change on a cache topic as `{event, id, items}`, leaving out null keys, and, unless it concerns drafts only, records it so `cache_changes_since` can replay it.';


create or replace function app_private.tg__cache_change() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform app_private.announce_cache_change(
    tg_argv[0],
    tg_argv[1],
    case when tg_op = 'DELETE' then old.id else new.id end
  );
  return null;
end;
$$;

comment on function app_private.tg__cache_change() is 'Announces and records the row''s change on the cache topic `TG_ARGV[0]` as event `TG_ARGV[1]`.';


create or replace function app_public.cache_changes_since(p_since timestamptz)
returns setof app_public.cache_change stable
begin atomic
  select c.* from app_public.cache_change c
  where c.created_at > p_since
  order by c.id;
end;

comment on function app_public.cache_changes_since(timestamptz) is E'@behavior +queryField:resource:list -queryField:resource:connection\nChanges to published content after `since` other than publishes, oldest first: what a cache subscriber missed while it was disconnected. Covers the last day.';


create or replace function app_public.cache_change_variant(p_change app_public.cache_change)
returns app_public.document_variant stable
begin atomic
  select v.* from app_public.document_variant v
  where p_change.topic = 'document_variant:all' and v.id = p_change.subject_id;
end;

comment on function app_public.cache_change_variant(app_public.cache_change) is 'The changed variant. Null once it was deleted, when the reader may not see it, and for other topics.';


create or replace function app_public.cache_change_collection(p_change app_public.cache_change)
returns app_public.collection stable
begin atomic
  select c.* from app_public.collection c
  where p_change.topic = 'collection:changed' and c.id = p_change.subject_id;
end;

comment on function app_public.cache_change_collection(app_public.cache_change) is 'The changed collection. Null when the reader may not see it, and for other topics.';


create or replace function app_public.cache_change_item_ids(p_change app_public.cache_change)
returns uuid[] stable
begin atomic
  select p_change.items
  where p_change.topic = 'collection:changed'
    and exists (select 1 from app_public.collection c where c.id = p_change.subject_id);
end;

comment on function app_public.cache_change_item_ids(app_public.cache_change) is 'The changed items of the collection. Null after a reindex, when more than 100 items changed, and when the reader may not see the collection.';


create or replace function app_private.prune_cache_changes(p_retention_days integer) returns integer
language sql volatile as $$
  with pruned as (
    delete from app_public.cache_change
    where created_at < now() - make_interval(days => p_retention_days)
    returning 1
  )
  select count(*)::integer from pruned
$$;

comment on function app_private.prune_cache_changes(integer) is 'Worker-only: deletes cache changes older than `p_retention_days`. Returns how many.';
