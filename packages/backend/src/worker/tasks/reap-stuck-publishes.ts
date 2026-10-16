import type { Task } from 'graphile-worker'

const STUCK_THRESHOLD = '15 minutes'

/**
 * SIGKILL safety net: re-enqueues `applyPublish` for any `'applying'` publish
 * that hasn't moved in {@link STUCK_THRESHOLD} and has no live worker job.
 */
export const reapStuckPublishes: Task<'reapStuckPublishes'> = async (
  _payload,
  helpers,
) => {
  const { rows } = await helpers.query<{ id: string }>(
    `select p.id
     from app_public.publish p
     where p.status = 'applying'
       and p.updated_at < now() - interval '${STUCK_THRESHOLD}'
       and not exists (
         select 1 from graphile_worker.jobs j
         where j.task_identifier = 'applyPublish'
           and j.key = 'apply-publish:' || p.id::text
           and app_private.job_is_live(j.locked_at, j.attempts, j.max_attempts)
       )`,
  )

  if (rows.length === 0) return

  await helpers.addJobs(
    rows.map(({ id }) => ({
      identifier: 'applyPublish',
      payload: { publishId: id },
      jobKey: `apply-publish:${id}`,
      maxAttempts: 3,
      queueName: 'publish',
    })),
  )

  helpers.logger.warn(
    `reapStuckPublishes: re-enqueued ${rows.length} stuck publish(es): ${rows
      .map((r) => r.id)
      .join(', ')}`,
  )
}
