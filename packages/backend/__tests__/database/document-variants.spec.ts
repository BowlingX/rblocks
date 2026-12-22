import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  asOwner,
  becomeAnonymous,
  becomeUser,
  openOwnerClient,
  openTestClient,
  withAnonymous,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import { publishVariant, withPublisher } from '../helpers/publish.js'
import {
  createDocumentWithContent,
  insertBareDocument,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

async function listVariants(client: PoolClient, documentId: string) {
  const { rows } = await client.query(
    `select id, display_name, order_index, start_at, end_at
     from app_public.document_variant
     where document_id = $1
     order by order_index`,
    [documentId],
  )
  return rows
}

async function publishBaseline(client: PoolClient, docId: string) {
  await asOwner(client, () =>
    client.query(
      `update app_public.document_variant
       set status = 'published', published_at = now(),
           published_data = coalesce(current_content, '{}'::jsonb),
           published_metadata = coalesce(current_metadata, '{}'::jsonb)
       where id = app_private.baseline_variant_id($1)`,
      [docId],
    ),
  )
}

async function pickVariant(
  client: PoolClient,
  docId: string,
  {
    at = null,
    live = true,
    pins = [],
  }: { at?: Date | null; live?: boolean; pins?: string[] } = {},
) {
  const { rows } = await client.query<{
    id: string
    display_name: string
    order_index: string
  }>(
    `select id, display_name, order_index
     from app_private.document_variant_pick($1, $2, $3, $4)`,
    [docId, live, at, pins],
  )
  return rows[0] ?? null
}

async function createOverlappingPublishedVariants(
  client: PoolClient,
  docId: string,
) {
  // Wide enough that a slow run cannot let the window lapse before the assert.
  const start = new Date(Date.now() - 3_600_000)
  const end = new Date(Date.now() + 3_600_000)
  const {
    rows: [low],
  } = await client.query(
    `select * from app_public.create_document_variant($1, 'L', null, $2, $3, 'a5')`,
    [docId, start, end],
  )
  const {
    rows: [high],
  } = await client.query(
    `select * from app_public.create_document_variant($1, 'H', null, $2, $3, 'b0')`,
    [docId, start, end],
  )
  await publishVariant(client, low.id)
  await publishVariant(client, high.id)
  return { low, high }
}

async function seedAnonReadableVariant(client: PoolClient) {
  await becomeUser(client)
  const docId = await createDocumentWithContent(client)
  await publishBaseline(client, docId)
  const {
    rows: [v],
  } = await client.query<{ id: string }>(
    `select id from app_public.document_variant where document_id = $1`,
    [docId],
  )
  await becomeAnonymous(client)
  return { docId, variantId: v!.id }
}

describe('document_variant CRUD', () => {
  describe('create_document_variant', () => {
    test('creates a new variant seeded from the baseline variant binary', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client, 'seed-binary')
        const future = new Date(Date.now() + 3_600_000)
        const later = new Date(Date.now() + 7_200_000)

        const { rows } = await client.query(
          `select * from app_public.create_document_variant(
             $1, $2, null, $3, $4, 'b0')`,
          [docId, 'Christmas takeover', future, later],
        )
        const variant = rows[0]!
        expect(variant.display_name).toBe('Christmas takeover')
        expect(variant.order_index).toBe('b0')
        expect(variant.start_at).toBeInstanceOf(Date)
        expect(variant.end_at).toBeInstanceOf(Date)
        expect(variant.data.toString()).toBe('seed-binary')

        const variants = await listVariants(client, docId)
        expect(variants).toHaveLength(2)
        // Lowest order_index first — the baseline.
        expect(variants[0]!.display_name).toBe('Default')
        expect(variants[1]!.display_name).toBe('Christmas takeover')
      }))

    test('starts with the baseline draft content and meta, without its hash', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await primeDefaultVariantCache(client, docId, {
          content: { root: [{ id: 'n' }] },
          metadata: { type: 'page', title: 'Home' },
        })
        const {
          rows: [variant],
        } = await client.query(
          `select id from app_public.create_document_variant($1, 'Copy', null, null, null, 'b0')`,
          [docId],
        )
        const { rows } = await client.query(
          `select current_content, current_metadata, content_hash
           from app_public.document_variant where id = $1`,
          [variant.id],
        )
        expect(rows[0]).toEqual({
          current_content: { root: [{ id: 'n' }] },
          current_metadata: { type: 'page', title: 'Home' },
          content_hash: null,
        })
      }))

    test('respects a client-provided p_variant_id (optimistic UI flow)', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const preallocated = (
          await client.query<{ uuidv7: string }>(`select uuidv7()`)
        ).rows[0]!.uuidv7
        const { rows } = await client.query(
          `select * from app_public.create_document_variant(
             $1, 'Pre-allocated', $2, null, null, 'b0')`,
          [docId, preallocated],
        )
        expect(rows[0]!.id).toBe(preallocated)
      }))

    test('refuses a 101st variant of one document', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await client.query(
          `select app_public.create_document_variant(
             $1, 'V' || i, null, null, null, 'b' || lpad(i::text, 3, '0'))
           from generate_series(1, 99) as i`,
          [docId],
        )
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'One more', null, null, null, 'c0')`,
            [docId],
          ),
        ).rejects.toMatchObject({ code: 'BL018' })
      }))

    test('rejects creating a variant for a document with no baseline variant', () =>
      withUser(async (client) => {
        const orphanId = await insertBareDocument(client)
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'Foo', null, null, null)`,
            [orphanId],
          ),
        ).rejects.toThrow(/no variants/u)
      }))

    test('anonymous users cannot create variants', () =>
      withAnonymous(async (client) => {
        await expect(
          client.query(
            `select app_public.create_document_variant(uuidv7(), 'Foo', null, null, null)`,
          ),
        ).rejects.toThrow(/permission denied/iu)
      }))

    test('rejects an inverted schedule window', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const start = new Date(Date.now() + 3_600_000)
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'Bad', null, $2, $3, 'b0')`,
            [docId, start, new Date(start.getTime() - 60_000)],
          ),
        ).rejects.toThrow(/document_variant_window_check/u)
      }))

    test('rejects an empty schedule window (start equals end)', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const start = new Date(Date.now() + 3_600_000)
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'Empty', null, $2, $2, 'b0')`,
            [docId, start],
          ),
        ).rejects.toThrow(/document_variant_window_check/u)
      }))

    test("plain 'user' role cannot create below the baseline (re-baselining is a publisher move)", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'Low', null, null, null, 'Zz')`,
            [docId],
          ),
        ).rejects.toThrow(/document_publish/u)
      }))

    test("plain 'user' role cannot create tying the baseline's key", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await expect(
          client.query(
            `select app_public.create_document_variant($1, 'Tie', null, null, null, 'a0')`,
            [docId],
          ),
        ).rejects.toThrow(/document_publish/u)
      }))

    test('places a key another variant holds right after it, and appends without a key', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const create = async (name: string, key: string | null) => {
          const { rows } = await client.query<{ order_index: string }>(
            `select order_index from app_public.create_document_variant($1, $2, null, null, null, $3)`,
            [docId, name, key],
          )
          return rows[0]!.order_index
        }
        expect(await create('One', 'a1')).toBe('a1')
        expect(await create('Three', 'a3')).toBe('a3')
        expect(await create('Two', 'a1')).toBe('a2')
        expect(await create('Last', null)).toBe('a4')
      }))

    test('publisher can create below the baseline, making the new variant the baseline', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query<{ id: string }>(
          `select id from app_public.create_document_variant($1, 'New base', null, null, null, 'Zz')`,
          [docId],
        )
        const {
          rows: [{ id: baseline } = { id: '' }],
        } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [docId],
        )
        expect(baseline).toBe(created!.id)
      }))
  })

  describe('update_document_variant_settings', () => {
    test('places a reordered key another variant holds right after it', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const create = async (key: string) => {
          const { rows } = await client.query<{ id: string }>(
            `select id from app_public.create_document_variant($1, $2, null, null, null, $2)`,
            [docId, key],
          )
          return rows[0]!.id
        }
        await create('a1')
        await create('a3')
        const moved = await create('a5')
        const { rows } = await client.query<{ order_index: string }>(
          `select order_index from app_public.update_document_variant_settings($1, null, null, null, false, false, 'a1')`,
          [moved],
        )
        expect(rows[0]!.order_index).toBe('a2')
      }))

    test('updates display_name and the schedule window', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Launch', null, null, null, 'b0')`,
          [docId],
        )

        const start = new Date(Date.now() + 60_000)
        const end = new Date(Date.now() + 3_600_000)
        const {
          rows: [updated],
        } = await client.query(
          `select * from app_public.update_document_variant_settings($1, $2, $3, $4)`,
          [created.id, 'Launch 2026', start, end],
        )

        expect(updated.display_name).toBe('Launch 2026')
        expect(updated.start_at).toBeInstanceOf(Date)
        expect(updated.end_at).toBeInstanceOf(Date)
      }))

    test('p_clear_start / p_clear_end set the window endpoints to null', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const future = new Date(Date.now() + 60_000)
        const later = new Date(Date.now() + 3_600_000)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Temp', null, $2, $3, 'b0')`,
          [docId, future, later],
        )
        expect(created.start_at).toBeInstanceOf(Date)
        expect(created.end_at).toBeInstanceOf(Date)

        const {
          rows: [cleared],
        } = await client.query(
          `select * from app_public.update_document_variant_settings($1, null, null, null, true, true)`,
          [created.id],
        )
        expect(cleared.start_at).toBeNull()
        expect(cleared.end_at).toBeNull()
      }))

    test('errors when the variant does not exist', () =>
      withPublisher(async (client) => {
        await expect(
          client.query(
            `select app_public.update_document_variant_settings(uuidv7(), 'X', null, null)`,
          ),
        ).rejects.toThrow(/not found/u)
      }))

    test("plain 'user' role can rename and reschedule a draft variant", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Draft', null, null, null, 'b0')`,
          [docId],
        )

        const start = new Date(Date.now() + 60_000)
        const end = new Date(Date.now() + 3_600_000)
        const {
          rows: [updated],
        } = await client.query(
          `select * from app_public.update_document_variant_settings($1, $2, $3, $4)`,
          [created.id, 'Draft 2026', start, end],
        )
        expect(updated.display_name).toBe('Draft 2026')
        expect(updated.start_at).toBeInstanceOf(Date)

        const {
          rows: [cleared],
        } = await client.query(
          `select * from app_public.update_document_variant_settings($1, null, null, null, true, true)`,
          [created.id],
        )
        expect(cleared.start_at).toBeNull()
        expect(cleared.end_at).toBeNull()
      }))

    test("plain 'user' role cannot change a variant's order_index", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Draft', null, null, null, 'b0')`,
          [docId],
        )
        await expect(
          client.query(
            `select app_public.update_document_variant_settings($1, null, null, null, false, false, 'c0')`,
            [created.id],
          ),
        ).rejects.toThrow(/document_publish/u)
      }))

    test("plain 'user' role cannot touch a published variant", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Live', null, null, null, 'b0')`,
          [docId],
        )
        await publishVariant(client, created.id)
        await expect(
          client.query(
            `select app_public.update_document_variant_settings($1, 'Renamed')`,
            [created.id],
          ),
        ).rejects.toThrow(/document_publish/u)
      }))

    test('rejects updating the window to an inverted range', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Draft', null, null, null, 'b0')`,
          [docId],
        )
        const start = new Date(Date.now() + 3_600_000)
        await expect(
          client.query(
            `select app_public.update_document_variant_settings($1, null, $2, $3)`,
            [created.id, start, new Date(start.getTime() - 60_000)],
          ),
        ).rejects.toThrow(/document_variant_window_check/u)
      }))
  })

  describe('delete_document_variant', () => {
    test('deletes a non-baseline variant', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [created],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Temp', null, null, null, 'b0')`,
          [docId],
        )
        await client.query(`select app_public.delete_document_variant($1)`, [
          created.id,
        ])
        const variants = await listVariants(client, docId)
        expect(variants).toHaveLength(1)
        expect(variants[0]!.display_name).toBe('Default')
      }))

    test('cannot delete the last remaining variant', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        const {
          rows: [baseline],
        } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [docId],
        )
        await expect(
          client.query(`select app_public.delete_document_variant($1)`, [
            baseline!.id,
          ]),
        ).rejects.toThrow(/last remaining variant/u)
      }))

    test('after deleting an old baseline, the next-lowest order_index becomes the baseline', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client)
        // Add a second variant; baseline is still the first one.
        const {
          rows: [newer],
        } = await client.query<{ id: string }>(
          `select id from app_public.create_document_variant(
             $1, 'Newer', null, null, null, 'b0')`,
          [docId],
        )
        const {
          rows: [originalBaseline],
        } = await client.query<{ id: string }>(
          `select id from app_public.document_variant
           where id = app_private.baseline_variant_id($1)`,
          [docId],
        )
        // Delete the original baseline ('a0'); the 'b0' row should become it.
        await client.query(`select app_public.delete_document_variant($1)`, [
          originalBaseline!.id,
        ])
        const {
          rows: [{ id: newBaseline } = { id: '' }],
        } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [docId],
        )
        expect(newBaseline).toBe(newer!.id)
      }))

    test('errors when the variant does not exist', () =>
      withPublisher(async (client) => {
        await expect(
          client.query(`select app_public.delete_document_variant(uuidv7())`),
        ).rejects.toThrow(/not found/u)
      }))

    test('rejects callers without the document_publish permission', () =>
      withUser(async (client) => {
        await expect(
          client.query(`select app_public.delete_document_variant(uuidv7())`),
        ).rejects.toThrow(/document_publish/u)
      }))

    test('concurrent deletes of a 2-variant document are serialized — exactly one wins, the other hits the min-1 guard', async () => {
      // Needs two live connections at READ COMMITTED: the withRootDb harness
      // runs a single SERIALIZABLE txn that rolls back, which would mask the race.
      const pub = ['race-pub', 'race-pub@test.com', 'Race Pub', 'publisher']

      await using setup = await openTestClient()
      await setup.client.query('begin')
      await becomeUser(setup.client, pub[0], pub[1], pub[2], pub[3])
      const docId = (
        await setup.client.query<{ id: string }>(
          `select document_id as id
           from app_public.create_document_with_content(uuidv7(), ''::bytea)`,
        )
      ).rows[0]!.id
      await setup.client.query(
        `select id from app_public.create_document_variant($1, 'Second', null, null, null, 'b0')`,
        [docId],
      )
      const variantA = (
        await setup.client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [docId],
        )
      ).rows[0]!.id
      const variantB = (
        await setup.client.query<{ id: string }>(
          `select id from app_public.document_variant
           where document_id = $1 and id <> $2`,
          [docId, variantA],
        )
      ).rows[0]!.id
      await setup.client.query('commit')

      try {
        await using connA = await openTestClient()
        await using connB = await openTestClient()

        await connA.client.query('begin')
        await becomeUser(connA.client, pub[0], pub[1], pub[2], pub[3])
        await connA.client.query(
          `select app_public.delete_document_variant($1)`,
          [variantA],
        )

        await connB.client.query('begin')
        await connB.client.query(`set local lock_timeout = '5s'`)
        await becomeUser(connB.client, pub[0], pub[1], pub[2], pub[3])
        const bDelete = connB.client
          .query(`select app_public.delete_document_variant($1)`, [variantB])
          .then(
            () => ({ failed: false, message: '' }),
            (error: unknown) => ({ failed: true, message: String(error) }),
          )

        await new Promise((resolve) => setTimeout(resolve, 300))
        await connA.client.query('commit')

        const bOutcome = await bDelete
        await connB.client.query('rollback')

        expect(bOutcome.failed).toBe(true)
        expect(bOutcome.message).toMatch(/last remaining variant/u)

        await using owner = await openOwnerClient()
        const remaining = (
          await owner.client.query<{ n: number }>(
            `select count(*)::int as n from app_public.document_variant where document_id = $1`,
            [docId],
          )
        ).rows[0]!.n
        expect(remaining).toBe(1)
      } finally {
        await using owner = await openOwnerClient()
        await owner.client.query(
          `delete from app_public.document where id = $1`,
          [docId],
        )
      }
    })
  })

  describe('document_variant_pick', () => {
    test('returns no variant when none is published', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const row = await pickVariant(client, docId)
        expect(row).toBeNull()
      }))

    test('picks among every variant in draft mode, without a baseline fallback', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const at = new Date('2030-12-24T12:00:00Z')
        const {
          rows: [christmas],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Christmas', null, $2, $3, 'b0')`,
          [
            docId,
            new Date('2030-12-01T00:00:00Z'),
            new Date('2031-01-01T00:00:00Z'),
          ],
        )
        expect(
          (await pickVariant(client, docId, { at, live: false }))?.id,
        ).toBe(christmas.id)
        expect(await pickVariant(client, docId, { at })).toBeNull()
        await asOwner(client, () =>
          client.query(
            `update app_public.document_variant set start_at = $2
             where id = app_private.baseline_variant_id($1)`,
            [docId, new Date('2031-06-01T00:00:00Z')],
          ),
        )
        expect(
          await pickVariant(client, docId, {
            at: new Date('2031-02-01T00:00:00Z'),
            live: false,
          }),
        ).toBeNull()
      }))

    test('lets up to 100 pins win for their own document only, and live pins reach only live variants', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const otherId = await createDocumentWithContent(client)
        await publishBaseline(client, docId)
        await publishBaseline(client, otherId)
        const {
          rows: [draft],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Draft', null, null, null, 'b0')`,
          [docId],
        )
        const pins = [draft.id]
        expect(
          (await pickVariant(client, docId, { pins, live: false }))?.id,
        ).toBe(draft.id)
        expect(
          (await pickVariant(client, otherId, { pins, live: false }))
            ?.display_name,
        ).toBe('Default')
        expect((await pickVariant(client, docId, { pins }))?.display_name).toBe(
          'Default',
        )
        await expect(
          client.query(
            `select row(null, array_fill(gen_random_uuid(), array[101]))::app_public.document_variant_context`,
          ),
        ).rejects.toMatchObject({ code: '23514' })
      }))

    test('returns the baseline when only the baseline is published', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await publishBaseline(client, docId)
        const row = await pickVariant(client, docId)
        const {
          rows: [{ id: baseline } = { id: '' }],
        } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [docId],
        )
        expect(row?.id).toBe(baseline)
      }))

    test('a higher-order_index variant beats the baseline during its window', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await publishBaseline(client, docId)
        const start = new Date(Date.now() - 3_600_000)
        const end = new Date(Date.now() + 3_600_000)
        const {
          rows: [christmas],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'X', null, $2, $3, 'b0')`,
          [docId, start, end],
        )
        await publishVariant(client, christmas.id)

        expect((await pickVariant(client, docId))?.id).toBe(christmas.id)
      }))

    test('falls back to baseline outside the non-baseline window', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        await publishBaseline(client, docId)
        const past = new Date(Date.now() - 7200_000)
        const ago = new Date(Date.now() - 3600_000)
        const {
          rows: [expired],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'X', null, $2, $3, 'b0')`,
          [docId, past, ago],
        )
        await publishVariant(client, expired.id)

        const {
          rows: [{ id: baseline } = { id: '' }],
        } = await client.query<{ id: string }>(
          `select app_private.baseline_variant_id($1) as id`,
          [docId],
        )
        expect((await pickVariant(client, docId))?.id).toBe(baseline)
      }))

    test('order_index breaks ties between overlapping non-baseline windows', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const { high } = await createOverlappingPublishedVariants(client, docId)

        expect((await pickVariant(client, docId))?.id).toBe(high.id)
      }))

    test('respects unset start_at as "no lower bound"', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const end = new Date(Date.now() + 60_000)
        const {
          rows: [openLeft],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'O', null, null, $2, 'b0')`,
          [docId, end],
        )
        await publishVariant(client, openLeft.id)
        expect((await pickVariant(client, docId))?.id).toBe(openLeft.id)
      }))

    test('end_at is exclusive', () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const at = new Date()
        const {
          rows: [v],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'E', null, $2, $3, 'b0')`,
          [docId, new Date(at.getTime() - 60_000), at],
        )
        await publishVariant(client, v.id)
        expect(await pickVariant(client, docId, { at: at })).toBeNull()
      }))

    test("keeps serving a 'changed' variant from its published_data snapshot", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client, 'baseline')
        await publishBaseline(client, docId)
        const {
          rows: [baseline],
        } = await client.query<{ id: string; published_data: unknown }>(
          `select id, published_data
           from app_public.document_variant where document_id = $1`,
          [docId],
        )

        // Simulate an editor save: current_content + content_hash change.
        // The variant-status trigger flips status from 'published' to 'changed'.
        await client.query(
          `update app_public.document_variant
           set current_content = $2::jsonb, content_hash = 'h-edited'
           where id = $1`,
          [baseline!.id, JSON.stringify({ root: { kind: 'edited-draft' } })],
        )
        const {
          rows: [after],
        } = await client.query<{ status: string; published_data: unknown }>(
          `select status, published_data
           from app_public.document_variant where id = $1`,
          [baseline!.id],
        )
        expect(after!.status).toBe('changed')
        expect(after!.published_data).toEqual(baseline!.published_data)

        const active = await pickVariant(client, docId)
        expect(active?.id).toBe(baseline!.id)
      }))

    test("prefers higher-order_index 'changed' variant over lower-order_index 'published'", () =>
      withUser(async (client) => {
        const docId = await createDocumentWithContent(client)
        const { high } = await createOverlappingPublishedVariants(client, docId)

        await client.query(
          `update app_public.document_variant
           set current_content = '{}'::jsonb, content_hash = 'h-high-edit'
           where id = $1`,
          [high.id],
        )
        const {
          rows: [highRow],
        } = await client.query<{ status: string }>(
          `select status from app_public.document_variant where id = $1`,
          [high.id],
        )
        expect(highRow!.status).toBe('changed')

        expect((await pickVariant(client, docId))?.id).toBe(high.id)
      }))

    test('skips variants whose published_data is null (never actually published)', () =>
      withRootDb(async (client) => {
        // becomeOwner-style direct seed bypasses the publish helpers so we can
        // construct an inconsistent state (status=published but no snapshot).
        // The defensive `published_data is not null` filter in the resolver
        // protects us from emitting such rows.
        await becomeUser(client)
        const docId = await createDocumentWithContent(client)
        await asOwner(client, () =>
          client.query(
            `update app_public.document_variant
             set status = 'published', published_at = now(),
                 published_data = null
             where id = app_private.baseline_variant_id($1)`,
            [docId],
          ),
        )
        const row = await pickVariant(client, docId)
        expect(row).toBeNull()
      }))
  })

  describe('anon access', () => {
    test('anon cannot read document_variant at all (no schema access)', () =>
      withRootDb(async (client) => {
        const { variantId } = await seedAnonReadableVariant(client)
        await expect(
          client.query(
            `select id, status, published_data
             from app_public.document_variant where id = $1`,
            [variantId],
          ),
        ).rejects.toThrow(/permission denied/iu)
      }))
  })

  describe('non-baseline variant in publish flow', () => {
    test('editing a non-baseline variant queues a publish_content op targeting that variant', () =>
      withPublisher(async (client) => {
        const docId = await createDocumentWithContent(client, 'seed')
        const {
          rows: [variant],
        } = await client.query(
          `select * from app_public.create_document_variant($1, 'Christmas', null, null, null, 'b0')`,
          [docId],
        )
        await client.query(
          `select * from app_public.add_tree_node(null, 'wrapper', $1, 'a0', 'wrapper', null)`,
          [docId],
        )
        await client.query(
          `update app_public.document_variant
           set data = $1, content_hash = 'h-christmas-edit'
           where id = $2`,
          [Buffer.from('christmas-edit'), variant.id],
        )

        const { rows: ops } = await client.query(
          `select operation, target_id from app_public.publish_operation
           where target_id = $1 and operation = 'publish_content'`,
          [variant.id],
        )
        expect(ops).toHaveLength(1)
      }))
  })
})
