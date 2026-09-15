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
