/**
 * SQL condition on `graphile_worker.jobs j`: the job runs now or will retry. An exhausted row keeps
 * its key forever, and a lock older than Graphile's 4-hour stale window belongs to a killed worker.
 */
export const LIVE_JOB = `(j.locked_at > now() - interval '4 hours' or (j.locked_at is null and j.attempts < j.max_attempts))`
