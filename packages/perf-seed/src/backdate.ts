import { withActor } from '@rblocks/backend/lib/pg-actor'
import { pool } from '@rblocks/backend/pg/pool'

import type { SessionRecord } from '#timeline/clock.js'

/** Lifecycle timestamps; windows, expiries and revocations keep their real times. */
const SHIFTED = [
  'created_at',
  'updated_at',
  'deleted_at',
  'published_at',
  'submitted_at',
  'applied_at',
  'classified_at',
  'createdAt',
  'updatedAt',
]

/** Signing keys, live credentials and transient bookkeeping stay on the real clock. */
const KEPT = [
  'app_auth.jwks',
  'app_auth.oauthAccessToken',
  'app_auth.oauthRefreshToken',
  'app_private.asset_upload',
  'app_private.pending_content_restore',
  'app_private.search_spec',
]

const CLOCK_SQL = `
create temp table seed_clock (
  real_from timestamptz primary key,
  real_to timestamptz not null,
  sim_from timestamptz not null,
  sim_to timestamptz not null
) on commit drop;

create or replace function pg_temp.sim(ts timestamptz) returns timestamptz
language sql stable strict as $$
  select coalesce(
    (select case
       when ts >= c.real_to then c.sim_to
       else c.sim_from + (c.sim_to - c.sim_from)
         * (extract(epoch from ts - c.real_from)
            / greatest(extract(epoch from c.real_to - c.real_from), 0.001))
     end
     from pg_temp.seed_clock c
     where c.real_from <= ts
     order by c.real_from desc
     limit 1),
    (select min(sim_from) from pg_temp.seed_clock))
$$;
`

const SHIFT_SQL = `
do $$
declare
  r record;
begin
  for r in
    select c.table_schema, c.table_name,
           string_agg(format('%I = pg_temp.sim(%I)', c.column_name, c.column_name), ', ') as sets
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema in ('app_public', 'app_private', 'app_auth')
      and c.data_type = 'timestamp with time zone'
      and c.column_name = any (current_setting('seed.shifted')::text[])
      and c.table_schema || '.' || c.table_name <> all (current_setting('seed.kept')::text[])
    group by 1, 2
  loop
    execute format('update %I.%I set %s', r.table_schema, r.table_name, r.sets);
  end loop;
end;
$$;

update app_public.publish_operation
set payload = jsonb_set(payload, '{deleted_at}', to_jsonb(pg_temp.sim((payload->>'deleted_at')::timestamptz)))
where payload ? 'deleted_at' and jsonb_typeof(payload->'deleted_at') = 'string';
`

/**
 * Moves every lifecycle timestamp into the simulated time of the session that wrote it, in one
 * transaction with triggers off (touch triggers would overwrite the values, audit triggers would
 * log the rewrite). Sessions are recorded in order, so the mapping keeps the order of events.
 */
export async function backdate(sessions: readonly SessionRecord[]) {
  await withActor(pool, null, async (client) => {
    await client.query('set local session_replication_role = replica')
    await client.query(CLOCK_SQL)
    await client.query(
      `insert into pg_temp.seed_clock
       select * from jsonb_to_recordset($1::jsonb)
         as s("realFrom" timestamptz, "realTo" timestamptz, "simFrom" timestamptz, "simTo" timestamptz)
       on conflict (real_from) do nothing`,
      [JSON.stringify(sessions)],
    )
    await client.query(
      `select set_config('seed.shifted', $1, true), set_config('seed.kept', $2, true)`,
      [`{${SHIFTED.join(',')}}`, `{${KEPT.join(',')}}`],
    )
    await client.query(SHIFT_SQL)
  })
}
