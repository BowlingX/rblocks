import type { PoolClient } from 'pg'

import { openOwnerClient, openTestClient } from './pg-session.js'
import { becomePublisher } from './publish.js'

/** Runs `setup` as a publisher in its own committed transaction, for races between connections. */
export async function committed<T>(setup: (client: PoolClient) => Promise<T>) {
  await using handle = await openTestClient()
  await handle.client.query('begin')
  await becomePublisher(handle.client)
  const result = await setup(handle.client)
  await handle.client.query('commit')
  return result
}

/** Deletes committed collection items for good, as the owner, with their publish operations and the submitted publishes left empty. */
export async function dropItems(ids: readonly string[]) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ publish_id: string }>(
    `delete from app_public.publish_operation where target_id = any ($1::uuid[])
     returning publish_id`,
    [ids],
  )
  await owner.client.query(
    `delete from app_public.publish p
     where p.id = any ($1::uuid[]) and p.status <> 'draft'
       and not exists (select 1 from app_public.publish_operation o where o.publish_id = p.id)`,
    [rows.map((row) => row.publish_id)],
  )
  await owner.client.query(
    'delete from app_public.collection_item where id = any ($1::uuid[])',
    [ids],
  )
}

/** Runs `first` in an open transaction, starts `second` on another connection, then commits `first`; returns how `second` ended. */
export async function race(
  first: (client: PoolClient) => Promise<unknown>,
  second: (client: PoolClient) => Promise<unknown>,
) {
  await using a = await openTestClient()
  await using b = await openTestClient()
  await a.client.query('begin')
  await becomePublisher(a.client)
  await first(a.client)
  await b.client.query('begin')
  await b.client.query(`set local lock_timeout = '5s'`)
  await becomePublisher(b.client)
  const outcome = second(b.client).then(
    () => null,
    (error: unknown) => error as { code: string; detail: string },
  )
  await new Promise((resolve) => setTimeout(resolve, 300))
  await a.client.query('commit')
  const error = await outcome
  await b.client.query(error ? 'rollback' : 'commit')
  return error
}
