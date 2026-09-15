import type { Task } from 'graphile-worker'

import { config } from '#config.js'

export const pruneAuditLog: Task<'pruneAuditLog'> = async (
  _payload,
  helpers,
) => {
  const { rows } = await helpers.query<{ pruned: number }>(
    `select app_private.prune_audit_log($1) as pruned`,
    [config.AUDIT_LOG_RETENTION_DAYS],
  )

  helpers.logger.info(`pruneAuditLog: deleted ${rows[0]?.pruned ?? 0} rows`)
}
