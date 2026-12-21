-- TG_ARGV: [0] event ('create'|'update'|'delete'), [1] topic template,
-- [2] optional column whose value replaces '$1' in the template.
-- The payload is only {event, id}; the subscription plan re-reads the row, so
-- NOTIFY stays under its 8KB limit.

create or replace function app_private.tg__graphql_subscription()
returns trigger language plpgsql as $$
declare
  v_process_new bool := TG_OP = 'INSERT' or TG_OP = 'UPDATE';
  v_process_old bool := TG_OP = 'UPDATE' or TG_OP = 'DELETE';
  v_event text := TG_ARGV[0];
  v_topic_template text := TG_ARGV[1];
  v_attribute text := case when TG_NARGS > 2 then TG_ARGV[2] else null end;
  v_record record;
  v_sub text;
  v_topic text;
  v_last_topic text;
begin
  for i in 0..1 loop
    if i = 0 and v_process_new then v_record := new;
    elsif i = 1 and v_process_old then v_record := old;
    else continue;
    end if;

    if v_attribute is not null then
      execute 'select ($1).' || quote_ident(v_attribute)
        using v_record into v_sub;
    end if;
    v_topic := case
      when v_sub is not null then replace(v_topic_template, '$1', v_sub)
      else v_topic_template
    end;

    -- Skip the duplicate notify when an UPDATE touches the same topic in both
    -- old and new (typical for non-scoped channels).
    if v_topic is distinct from v_last_topic then
      v_last_topic := v_topic;
      perform pg_notify(v_topic, json_build_object(
        'event', v_event,
        'id', v_record.id
      )::text);
    end if;
  end loop;
  return v_record;
end;
$$;


-- Statement-level: one statement often rewrites a node and its whole subtree
-- (move, re-slug, reorder), and one event per row floods every editor.
create or replace function app_private.tg__graphql_tree_update()
returns trigger language plpgsql as $$
declare
  v_roots jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'event', case when exists (select 1 from new_rows c where c.parent_id = n.id) then 'subtree' else 'update' end,
    'id', n.id
  )), '[]')
  into v_roots
  from new_rows n
  where not exists (select 1 from new_rows p where p.id = n.parent_id);

  if jsonb_array_length(v_roots) > 50 then
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'refresh', 'id', null)::text);
  else
    perform pg_notify(TG_ARGV[0], r::text) from jsonb_array_elements(v_roots) r;
  end if;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_update() is 'Announces a tree statement once per changed subtree: `update` for a single row, `subtree` for a node rewritten with its descendants (clients refetch that subtree), `refresh` when more than 50 subtrees changed.';


-- Statement-level: a cascade runs one delete statement per deleted parent, and
-- only the top of the deleted branch still has a live parent (or none).
create or replace function app_private.tg__graphql_tree_delete()
returns trigger language plpgsql as $$
declare
  v_id uuid;
begin
  for v_id in execute format(
    'select o.id from old_rows o
     where o.parent_id is null
        or exists (select 1 from %I.%I t where t.id = o.parent_id)',
    TG_TABLE_SCHEMA, TG_TABLE_NAME
  ) loop
    perform pg_notify(TG_ARGV[0], json_build_object('event', 'delete', 'id', v_id)::text);
  end loop;
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_delete() is 'Announces a tree delete once per deleted branch: only the top-most deleted row gets a `delete` event, and clients drop its descendants with it.';


create or replace function app_private.tg__graphql_tree_insert()
returns trigger language plpgsql as $$
begin
  if current_setting('app.tree_events_deferred', true) = 'on' then
    return null;
  end if;
  perform pg_notify(TG_ARGV[0], json_build_object('event', 'create', 'id', new.id)::text);
  return null;
end;
$$;

comment on function app_private.tg__graphql_tree_insert() is 'Announces an inserted tree row as `create`, unless the transaction deferred tree events to announce a whole branch at once.';


create or replace function app_private.tg__date_at_commit() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  execute format('update %I.%I set %I = clock_timestamp() where id = $1', tg_table_schema, tg_table_name, tg_argv[0])
    using new.id;
  return null;
end;
$$;

comment on function app_private.tg__date_at_commit() is 'For a deferred constraint trigger: sets the row''s column `TG_ARGV[0]` to the end of its transaction, when the change goes live. A replay by time would miss a change dated earlier in a long transaction.';
