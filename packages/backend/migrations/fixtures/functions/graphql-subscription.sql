-- Generic trigger function: emits pg_notify on INSERT/UPDATE/DELETE so the
-- PostGraphile subscription plugin can fan it out to GraphQL clients.
--
-- Trigger args (TG_ARGV):
--   [0] event name     ('create' | 'update' | 'delete')
--   [1] topic template (e.g. 'document_tree:all', 'document_tree:doc:$1')
--   [2] (optional) column on NEW/OLD whose value replaces '$1' in the template
--
-- Payload is intentionally minimal — just {event, id}. The subscription plan
-- on the server does a PK lookup to materialise the row with the fields the
-- client asks for. This avoids Postgres' 8KB NOTIFY limit (large jsonb
-- before-state snapshots can exceed it) and keeps notification cost flat.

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
