import { defineCollection, defineDocument, field } from '@rblocks/core/schema'
import { beforeEach, expect, it } from 'vitest'
import * as z from 'zod'

import { STAMPS } from '#tools/__fixtures__/stamps.js'
import {
  callTool,
  failure,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'
import { itemState } from '#tools/collections/__fixtures__/items.js'

import { registerReadListsTool } from './read-lists.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publishable: true,
  fields: z.object({ title: field.string() }),
})

const page = defineDocument({
  type: 'page',
  meta: z.object({ title: field.string() }),
})

const postRow = (rowId: string, draftData: unknown) =>
  itemState({ rowId, orderIndex: null, draftData })

const pageRow = (rowId: string, title: string) => ({
  rowId,
  type: 'page',
  name: title,
  slugPath: rowId,
  treePath: [rowId],
  status: 'published',
  data: { title },
  publishedAt: '2026-10-01T00:00:00Z',
  ...STAMPS,
  variant: { rowId: `v-${rowId}`, displayName: 'Default' },
})

let client = recordingClient()

beforeEach(() => {
  client = recordingClient()
})

function readLists(args: Record<string, unknown>) {
  return callTool(
    (server) =>
      registerReadListsTool(server, {
        gql: client.gql,
        collectionRegistry: { posts },
        documentTypeRegistry: { page },
      }),
    args,
  )
}

it('read_render_lists: reads collection drafts as the caller', async () => {
  client.respondWith({
    data: {
      collectionItemsBatch: [
        { items: [postRow('p1', { title: 'Two sides of Mykonos' })] },
      ],
    },
  })
  const result = await readLists({
    drafts: true,
    collections: [{ collection: 'posts', first: 3 }],
  })
  expect(client.lastCall().variables).toMatchObject({ published: false })
  expect(result.structuredContent).toEqual({
    collections: [
      {
        items: [
          expect.objectContaining({
            id: 'p1',
            data: { title: 'Two sides of Mykonos' },
          }),
        ],
        nextCursor: null,
      },
    ],
    documents: [],
  })
})

it('read_render_lists: reads published pages, each showing the variant the context picks', async () => {
  client.respondWith({
    data: { documentItemsBatch: [{ items: [pageRow('d1', 'Homepage')] }] },
  })
  const result = await readLists({
    drafts: false,
    context: { at: '2031-01-01T00:00:00Z', variants: ['v1'] },
    documents: [{ where: { $type: 'page', $parent: null } }],
  })
  expect(client.lastCall().variables).toMatchObject({
    published: true,
    queries: [{ context: { at: '2031-01-01T00:00:00Z', variants: ['v1'] } }],
  })
  expect(result.structuredContent).toMatchObject({
    collections: [],
    documents: [{ items: [{ id: 'd1', name: 'Homepage' }] }],
  })
})

it('read_render_lists: answers a failed read in its place', async () => {
  client.respondWith(failure(new Error('content:read is missing')))
  const result = await readLists({
    drafts: true,
    collections: [{ collection: 'posts' }],
  })
  expect(result.structuredContent).toEqual({
    collections: [{ error: 'content:read is missing' }],
    documents: [],
  })
})

it('read_render_lists: refuses a collection the app does not define', async () => {
  const result = await readLists({
    drafts: true,
    collections: [{ collection: 'nope' }],
  })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain(
    'The app defines no collection "nope".',
  )
  expect(client.sent).toEqual([])
})
