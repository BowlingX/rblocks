import type { Task } from 'graphile-worker'

/** Safety net for flips lost to a crash or a restored database: queues every missing one. */
export const reconcileVariantWindows: Task<'reconcileVariantWindows'> = async (
  _payload,
  helpers,
) => {
  const { rows } = await helpers.query<{ queued: number }>(
    'select app_private.reconcile_variant_windows() as queued',
  )
  const queued = rows[0]?.queued ?? 0
  if (queued > 0) {
    helpers.logger.warn(
      `reconcileVariantWindows: queued ${queued} missing flip(s)`,
    )
  }
}
