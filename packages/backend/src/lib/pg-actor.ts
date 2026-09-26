import type { Pool, PoolClient } from 'pg'

export type Queryable = Pick<Pool | PoolClient, 'query'>

/** Whom an auth-pool write is audited as. */
export interface Actor {
  userId: string
  clientId: string | null
}

export async function withActor<T>(
  pool: Pool,
  actor: Actor | null | undefined,
  body: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    if (actor) {
      await client.query(
        `select set_config('jwt.claims.user_id', $1, true),
                set_config('jwt.claims.client_id', coalesce($2, ''), true)`,
        [actor.userId, actor.clientId],
      )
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
