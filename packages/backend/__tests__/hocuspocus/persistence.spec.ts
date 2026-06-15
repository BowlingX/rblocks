import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import type { CollabContext } from '#hocuspocus/context.js'

import { storeDocumentState } from '#hocuspocus/persistence.js'
import { contentHash } from '#lib/canonical-json.js'

import { createDocumentWithContent } from '../helpers/tree.js'
import {
  becomeUser,
  createTestUser,
  openOwnerClient,
  openTestClient,
  setup,
} from '../helpers/utils.js'

setup()

describe('contentHash', () => {
  test('produces identical hashes for structurally-equal payloads regardless of key order', () => {
    const a = contentHash({
      content: { root: [{ type: 'Text', props: { body: 'hi' } }] },
      metadata: { name: 'doc', type: 'page' },
    })
    const b = contentHash({
      metadata: { type: 'page', name: 'doc' },
      content: { root: [{ type: 'Text', props: { body: 'hi' } }] },
    })
    expect(a).toBe(b)
  })

  test('differs when content differs', () => {
    const a = contentHash({
      content: { root: [{ type: 'Text', props: { body: 'hi' } }] },
      metadata: {},
    })
    const b = contentHash({
      content: { root: [{ type: 'Text', props: { body: 'hello' } }] },
      metadata: {},
    })
    expect(a).not.toBe(b)
  })

  test('differs when metadata differs', () => {
    const a = contentHash({
      content: { root: [] },
      metadata: { name: 'v1' },
    })
    const b = contentHash({
      content: { root: [] },
      metadata: { name: 'v2' },
    })
    expect(a).not.toBe(b)
  })

  test('preserves array order (arrays are sequences, not bags)', () => {
    const a = contentHash({
      content: { root: [{ type: 'A' }, { type: 'B' }] },
      metadata: {},
    })
    const b = contentHash({
      content: { root: [{ type: 'B' }, { type: 'A' }] },
      metadata: {},
    })
    expect(a).not.toBe(b)
  })
})

async function getVariantId(docId: string): Promise<string> {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ id: string }>(
    `select app_private.baseline_variant_id($1) as id`,
    [docId],
  )
  return rows[0]!.id
}

describe('storeDocumentState', () => {
  let context: CollabContext
  let cleanupIds: string[] = []

  beforeAll(async () => {
    const user = await createTestUser('persist@test.com')
    context = {
      session: {
        user: {
          id: user.id,
          email: user.email ?? 'persist@test.com',
          name: user.name ?? 'Persist',
          role: 'user',
        },
        permissions: [
          'content_read',
          'content_write',
          'content_read_published',
        ],
      },
    } as CollabContext
  })

  afterAll(async () => {
    await using owner = await openOwnerClient()
    for (const id of cleanupIds) {
      await owner.client.query(
        `delete from app_public.document where id = $1`,
        [id],
      )
    }
    cleanupIds = []
  })

  async function newVariantBinary(): Promise<{
    docId: string
    binary: Buffer
  }> {
    // create_document_with_content requires is_authenticated() — wrap in a
    // BEGIN/COMMIT so the set_config(..., true) calls in becomeUser are
    // visible to the subsequent query. Outside a txn the LOCAL setting
    // resets after the statement returns.
    await using handle = await openTestClient()
    await handle.client.query('begin')
    await becomeUser(
      handle.client,
      context.session.user.id,
      context.session.user.email,
      context.session.user.name ?? 'Persist',
      'user',
    )
    const ydoc = new Y.Doc()
    ydoc.getMap('structure')
    const binary = Buffer.from(Y.encodeStateAsUpdate(ydoc))
    const docId = await createDocumentWithContent(handle.client, binary)
    await handle.client.query('commit')
    cleanupIds.push(docId)
    return { docId, binary }
  }

  test('throws when the variant was deleted before the UPDATE lands', async () => {
    const { docId, binary } = await newVariantBinary()
    const variantId = await getVariantId(docId)

    await using owner = await openOwnerClient()
    await owner.client.query(
      `delete from app_public.document_variant where id = $1`,
      [variantId],
    )

    await expect(
      storeDocumentState(variantId, binary, context),
    ).rejects.toThrow(/not found/u)
  })

  test('falls back to binary-only write when serializeFromBinary throws', async () => {
    const { docId } = await newVariantBinary()
    const variantId = await getVariantId(docId)

    // Snapshot the (valid) baseline state so we can prove it survives.
    await using owner = await openOwnerClient()
    const { rows: before } = await owner.client.query<{
      content_hash: string | null
      current_content: unknown
    }>(
      `select content_hash, current_content from app_public.document_variant
       where id = $1`,
      [variantId],
    )

    // A buffer that is *not* a valid Yjs update payload. The library raises
    // when applyUpdate hits malformed varints.
    const garbage = Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff])

    await storeDocumentState(variantId, garbage, context)

    const { rows: after } = await owner.client.query<{
      data: Buffer
      content_hash: string | null
      current_content: unknown
    }>(
      `select data, content_hash, current_content
       from app_public.document_variant where id = $1`,
      [variantId],
    )
    // Binary was written through (source of truth preserved).
    expect(after[0]!.data.equals(garbage)).toBe(true)
    // current_* columns frozen at the prior valid state — not clobbered.
    expect(after[0]!.content_hash).toBe(before[0]!.content_hash)
    expect(after[0]!.current_content).toEqual(before[0]!.current_content)
  })
})
