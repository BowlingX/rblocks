import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { observeNotifications } from '../helpers/notifications.js'
import {
  asOwner,
  becomeOwner,
  openOwnerClient,
  withOwner,
  withUser,
} from '../helpers/pg-session.js'
import { becomePublisher, publishVariant } from '../helpers/publish.js'
import {
  createDocumentWithContent,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

async function windowedVariant(client: PoolClient, publish = true) {
  const id = await createDocumentWithContent(client)
  await primeDefaultVariantCache(client, id)
  await asOwner(client, () =>
    client.query(
      `update app_public.document_variant
       set start_at = now() + interval '1 hour', end_at = now() + interval '2 hours'
       where id = $1`,
      [id],
    ),
  )
  if (publish) await publishVariant(client, id)
  return id
}

function takeOffline(client: PoolClient, id: string) {
  return asOwner(client, () =>
    client.query(
      `update app_public.document_variant set status = 'draft', published_data = null where id = $1`,
      [id],
    ),
  )
}

async function flipAt(client: PoolClient, id: string) {
  const { rows } = await withOwner(client, () =>
    client.query<{ at: string }>(
      `select (extract(epoch from j.run_at - now()) / 60)::int || ' min' as at
       from graphile_worker.jobs j where j.key = 'variant-window:' || $1`,
      [id],
    ),
  )
  return rows[0]?.at ?? null
}

describe('variant window flips', () => {
  test('a live variant queues its flip at the next window edge, following window changes', () =>
    withUser(async (client) => {
      const id = await windowedVariant(client, false)
      expect(await flipAt(client, id)).toBeNull()

      await publishVariant(client, id)
      expect(await flipAt(client, id)).toBe('60 min')

      await asOwner(client, () =>
        client.query(
          `update app_public.document_variant set start_at = null where id = $1`,
          [id],
        ),
      )
      expect(await flipAt(client, id)).toBe('120 min')
    }))

  test('one statement taking several windowed variants live queues the flip of each', () =>
    withUser(async (client) => {
      const first = await windowedVariant(client, false)
      const second = await windowedVariant(client, false)

      await asOwner(client, () =>
        client.query(
          `update app_public.document_variant
           set status = 'published', published_data = current_content
           where id = any ($1::uuid[])`,
          [[first, second]],
        ),
      )

      expect([
        await flipAt(client, first),
        await flipAt(client, second),
      ]).toEqual(['60 min', '60 min'])
    }))

  test('unpublishing or deleting a variant drops its flip', () =>
    withUser(async (client) => {
      const unpublished = await windowedVariant(client)
      const deleted = await windowedVariant(client)

      await takeOffline(client, unpublished)
      await withOwner(client, () =>
        client.query(`delete from app_public.document where id = $1`, [
          deleted,
        ]),
      )

      expect(await flipAt(client, unpublished)).toBeNull()
      expect(await flipAt(client, deleted)).toBeNull()
    }))

  test('the reconciler queues missing flips', () =>
    withUser(async (client) => {
      const id = await windowedVariant(client)
      await withOwner(client, async () => {
        await client.query(
          `select graphile_worker.remove_job('variant-window:' || $1)`,
          [id],
        )
        await client.query('select app_private.reconcile_variant_windows()')
      })

      expect(await flipAt(client, id)).toBe('60 min')
    }))

  test('a flip announces the window on the variant channel and keeps the next edge queued', async () => {
    let id = ''
    try {
      const events = await observeNotifications(
        ['document_variant:all'],
        async (client) => {
          await becomePublisher(client)
          id = await windowedVariant(client)
          await becomeOwner(client)
          await client.query('select app_private.flip_variant_window($1)', [id])
        },
        1,
      )

      expect(events.map((event) => event.payload)).toContainEqual({
        event: 'window',
        id,
      })
    } finally {
      await using owner = await openOwnerClient()
      expect(await flipAt(owner.client, id)).toBe('60 min')
      await owner.client.query(
        `delete from app_public.document where id = $1`,
        [id],
      )
    }
  })
})
