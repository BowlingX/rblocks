import type { Task } from 'graphile-worker'

export function purgeExpiredRows<T extends keyof GraphileWorker.Tasks>(
  name: T,
  table: string,
  noun: string,
): Task<T> {
  return async (_payload, helpers) => {
    const { rowCount } = await helpers.query(
      `delete from app_auth."${table}" where "expiresAt" < now()`,
    )
    if (rowCount) {
      helpers.logger.info(`${name}: purged ${rowCount} expired ${noun}(s)`)
    }
  }
}

export function purgeRetainedRows<T extends keyof GraphileWorker.Tasks>(
  name: T,
  sql: string,
  retentionDays: number,
  noun: string,
): Task<T> {
  return async (_payload, helpers) => {
    const { rows } = await helpers.query<{ purged: number }>(sql, [
      retentionDays,
    ])
    const purged = rows[0]?.purged ?? 0
    if (purged > 0) {
      helpers.logger.info(`${name}: purged ${purged} ${noun}(s)`)
    }
  }
}
