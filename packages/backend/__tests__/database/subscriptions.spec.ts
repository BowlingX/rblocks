import type { PoolClient } from 'pg'

import { describe, expect, test, vi } from 'vitest'

import {
  becomeOwner,
  becomeUser,
  openOwnerClient,
} from '../helpers/pg-session.js'
import { addTreeFolder } from '../helpers/tree.js'

interface Notification {
  channel: string
  payload: { event: string; id: string }
}

interface ListenerHandle extends AsyncDisposable {
  events: Notification[]
}

async function openListener(channels: string[]): Promise<ListenerHandle> {
  const client = await getDbPool().connect()
  const events: Notification[] = []
  client.on('notification', (msg) => {
    if (!msg.payload) return
    events.push({ channel: msg.channel, payload: JSON.parse(msg.payload) })
  })
  try {
    for (const ch of channels) {
      await client.query(`LISTEN "${ch}"`)
    }
  } catch (e) {
    client.release()
    throw e
  }
  return {
    events,
    async [Symbol.asyncDispose]() {
      try {
        for (const ch of channels) {
          await client.query(`UNLISTEN "${ch}"`).catch(() => {})
        }
      } finally {
        client.release()
      }
    },
  }
}

interface WriterTxn extends AsyncDisposable {
  client: PoolClient
  commit(): Promise<void>
}

async function openWriterTxn(): Promise<WriterTxn> {
  const client = await getDbPool().connect()
  try {
    await client.query('BEGIN')
  } catch (e) {
    client.release()
    throw e
  }
  let committed = false
  return {
    client,
    async commit() {
      await client.query('COMMIT')
      committed = true
    },
    async [Symbol.asyncDispose]() {
      try {
        if (!committed) await client.query('ROLLBACK').catch(() => {})
      } finally {
        client.release()
      }
    },
  }
}

/**
 * Subscribes a separate pg connection to `channels`, runs `mutate` against
 * its own connection that auto-commits (no BEGIN), then waits for at least
 * `minEvents` notifications. Notifications are only delivered to LISTENers
 * after COMMIT, so the writer cannot share a transaction with the test
 * runner's usual ROLLBACK-on-finish helper (which would suppress all
 * notifies). All NOTIFYs of one transaction arrive in a single burst on
 * commit, so once `minEvents` are in, the set is complete — exact-match
 * assertions on the result stay valid.
 */
async function observeNotifications(
  channels: string[],
  mutate: (client: PoolClient) => Promise<void>,
  minEvents: number,
): Promise<Notification[]> {
  await using listener = await openListener(channels)

  {
    // Run inside a transaction so set_config('...', ..., true) (used by
    // becomeUser to set jwt.claims.user_id etc.) persists across the
    // subsequent statements.
    await using writer = await openWriterTxn()
    await becomeOwner(writer.client)
    await mutate(writer.client)
    await writer.commit()
  }

  await vi.waitFor(
    () => {
      expect(listener.events.length).toBeGreaterThanOrEqual(minEvents)
    },
    { timeout: 10_000, interval: 25 },
  )
  return listener.events
}

describe('pg_notify subscription triggers', () => {
  test('document_tree:all fires create/update/delete', async () => {
    let treeId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomeUser(
          client,
          'sub-test-user',
          'sub@test.com',
          'Sub Test',
          'publisher',
        )
        const folder = await addTreeFolder(client, null, 'Sub Trigger Test')
        treeId = folder.id
        await client.query(
          `update app_public.document_tree set name = 'Renamed' where id = $1`,
          [treeId],
        )
        await client.query(`select * from app_public.delete_tree_node($1)`, [
          treeId,
        ])
      },
      3,
    )
    const channel = events.filter((e) => e.channel === 'document_tree:all')
    const names = channel.map((e) => e.payload.event)
    expect(names).toContain('create')
    expect(names).toContain('update')
    expect(names).toContain('delete')
    for (const e of channel) {
      expect(typeof e.payload.id).toBe('string')
      expect(e.payload.id.length).toBeGreaterThan(0)
    }

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = $1`,
      [treeId],
    )
  })

  test('publish:all fires create + status-flip update only', async () => {
    let publishId = ''
    const events = await observeNotifications(
      ['publish:all'],
      async (client) => {
        await client.query(
          `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
           values ('sub-pub-user', 'Sub Pub', 'sub-pub@test.com', true, 'publisher', now(), now())
           on conflict (id) do nothing`,
        )
        // Use 'pending' to avoid the publish_only_one_draft unique constraint
        // colliding with any leftover draft from a sibling test.
        const {
          rows: [pub],
        } = await client.query<{ id: string }>(
          `insert into app_public.publish (status, created_by)
           values ('pending', 'sub-pub-user')
           returning id`,
        )
        publishId = pub!.id
        // updated_at-only change — must NOT fire (trigger is `update of status`)
        await client.query(
          `update app_public.publish set updated_at = now() where id = $1`,
          [publishId],
        )
        // status flip — must fire
        await client.query(
          `update app_public.publish set status = 'applied' where id = $1`,
          [publishId],
        )
      },
      2,
    )
    const pubEvents = events.filter((e) => e.channel === 'publish:all')
    expect(pubEvents.map((e) => e.payload.event)).toEqual(['create', 'update'])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(`delete from app_public.publish where id = $1`, [
      publishId,
    ])
    await cleanup.client.query(
      `delete from app_auth."user" where id = 'sub-pub-user'`,
    )
  })
})
