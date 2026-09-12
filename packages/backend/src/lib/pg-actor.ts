import type { Pool, PoolClient } from 'pg'

export type Queryable = Pick<Pool | PoolClient, 'query'>

export async function withActor<T>(
  pool: Pool,
  actorUserId: string | null | undefined,
  body: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    if (actorUserId) {
      await client.query(`select set_config('jwt.claims.user_id', $1, true)`, [
        actorUserId,
      ])
    }
    const result = await body(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
