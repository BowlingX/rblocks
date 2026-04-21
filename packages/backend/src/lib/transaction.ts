import type { Helpers } from 'graphile-worker'
import type { PoolClient } from 'pg'

export function withTransaction<T>(
  helpers: Helpers,
  callback: (client: PoolClient) => Promise<T>,
) {
  return helpers.withPgClient(async (client) => {
    await client.query('BEGIN')
    try {
      const result = await callback(client)
      await client.query('COMMIT')
      return result
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    }
  })
}
