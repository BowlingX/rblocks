import type { PoolClient } from 'pg'

import { expect, vi } from 'vitest'

import { becomeOwner } from './pg-session.js'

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
  const collect = (msg: { channel: string; payload?: string }) => {
    if (!msg.payload) return
    events.push({ channel: msg.channel, payload: JSON.parse(msg.payload) })
  }
  const release = () => {
    client.off('notification', collect)
    client.release()
  }
  client.on('notification', collect)
  try {
    for (const ch of channels) {
      await client.query(`LISTEN "${ch}"`)
    }
  } catch (e) {
    release()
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
        release()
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

export async function observeNotifications(
  channels: string[],
  mutate: (client: PoolClient) => Promise<void>,
  minEvents: number,
): Promise<Notification[]> {
  await using listener = await openListener(channels)

  {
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
