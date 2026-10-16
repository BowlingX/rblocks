create or replace function app_private.job_is_live(
  p_locked_at timestamptz, p_attempts integer, p_max_attempts integer
) returns boolean
language sql stable as $$
  select p_locked_at > now() - interval '4 hours' or (p_locked_at is null and p_attempts < p_max_attempts);
$$;

comment on function app_private.job_is_live(timestamptz, integer, integer) is 'Whether a `graphile_worker.jobs` row runs now or will retry. An exhausted row keeps its key forever, and a lock older than Graphile''s 4-hour stale window belongs to a killed worker.';
