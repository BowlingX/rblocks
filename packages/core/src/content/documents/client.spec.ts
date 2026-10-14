import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod'

import { defineDocument } from '#schema/document.js'
import { field } from '#schema/fields/index.js'

import type { DocumentClientOptions } from './page-reader.js'

import { createDocumentBatchReader } from './batch.js'
import { createDocumentClient } from './client.js'

const registry = {
  page: defineDocument({
    type: 'page',
    meta: z.object({
      title: field.string(),
      summary: field.string().default(''),
    }),
    defaultMeta: () => ({ title: 'Untitled' }),
  }),
  post: defineDocument({
    type: 'post',
    meta: z.object({ title: field.string(), date: field.string() }),
  }),
}

const row = (id: string, type: string | null, data: unknown) => ({
  rowId: id,
  type,
  name: id,
  slugPath: `about/${id}`,
  treePath: ['about', id],
  status: 'published',
  data,
  publishedAt: '2026-10-01T00:00:00Z',
  createdAt: '2026-09-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  variant: {
    rowId: `v-${id}`,
    displayName: 'Default',
    startAt: null,
    endAt: null,
  },
})

const pages = (...batch: unknown[][]) => ({
  data: { documentItemsBatch: batch.map((items) => ({ items })) },
})

function sourceOf(...responses: unknown[]) {
  const fetchFn = vi.fn<typeof fetch>(async () =>
    Response.json(responses.shift()),
  )
  const variables = (call = 0) =>
    JSON.parse(String(fetchFn.mock.calls[call]?.[1]?.body)).variables
  return {
    source: { endpoint: 'http://cms/api/graphql', fetchFn },
    fetchFn,
    variables,
  }
}

function clientOf(options: DocumentClientOptions, ...responses: unknown[]) {
  const { source, variables } = sourceOf(...responses)
  const onInvalidItem = vi.fn()
  const client = createDocumentClient(registry, source, {
    onInvalidItem,
    ...options,
  })
  return { client, onInvalidItem, variables }
}

describe('document client', () => {
  it('reads one page of live pages with meta defaults, skipping unknown types and invalid meta', async () => {
    const { client, onInvalidItem, variables } = clientOf(
      {},
      pages([
        row('a', 'page', {}),
        row('b', 'post', { title: 'B' }),
        row('c', 'gone', {}),
        row('d', 'post', { title: 'D', date: '2026-01-01' }),
      ]),
    )

    const page = await client.find({ first: 3 })

    expect(page.items.map((item) => [item.id, item.data])).toEqual([
      ['a', { title: 'Untitled', summary: '' }],
    ])
    expect(page.items[0]).toMatchObject({
      variant: { id: 'v-a', name: 'Default', startAt: null, endAt: null },
      tree: { ids: ['about', 'a'], slugPath: 'about/a' },
    })
    expect(page.nextCursor).toBe('c')
    expect(onInvalidItem.mock.calls.map(([id]) => id)).toEqual(['b', 'c'])
    expect(variables()).toEqual({
      queries: [
        {
          filter: null,
          sort: null,
          desc: false,
          after: null,
          offset: null,
          first: 4,
          fields: null,
          context: { at: null, variants: null },
        },
      ],
      published: true,
      ancestors: false,
    })
  })

  it('reads drafts in a canonical context, narrowed to fields, with ancestors parsed by their own type', async () => {
    const { client, variables } = clientOf(
      { drafts: true },
      pages([
        {
          ...row('d', 'post', { title: 'D', date: '2026-01-01' }),
          ancestorsList: [
            row('about', 'page', { title: 'About', summary: 'Us' }),
          ],
        },
      ]),
    )

    const { items } = await client.find({
      where: { $type: 'post' },
      fields: ['title'],
      expand: ['$ancestors'],
      context: { at: new Date('2031-01-01'), variants: ['v2', 'v1', 'v2'] },
    })

    expect(
      items.map((item) => [item.data, item.ancestors.map((a) => a.data)]),
    ).toEqual([[{ title: 'D' }, [{ title: 'About' }]]])
    expect(variables()).toMatchObject({
      queries: [
        {
          filter: { $type: 'post' },
          fields: ['title'],
          context: { at: '2031-01-01T00:00:00.000Z', variants: ['v1', 'v2'] },
        },
      ],
      published: false,
      ancestors: true,
    })
    expectTypeOf(items[0]!.type).toEqualTypeOf<'post'>()
    expectTypeOf(items[0]!.data).toEqualTypeOf<{ title: string }>()
  })

  it('counts matching pages up to the cap', async () => {
    const { client, variables } = clientOf(
      {},
      { data: { documentItemsCount: 3 } },
    )

    expect(await client.count({ where: { $type: 'post' }, cap: 5 })).toBe(3)
    expect(variables()).toEqual({
      published: true,
      context: { at: null, variants: null },
      filter: { $type: 'post' },
      cap: 5,
    })
  })
})

describe('document batch reader', () => {
  it('reads queries with and without ancestors in one request each, answered in query order', async () => {
    const { source, fetchFn, variables } = sourceOf(
      pages([row('a', 'page', {})], [row('b', 'page', {})]),
      pages([{ ...row('c', 'page', {}), ancestorsList: [] }]),
    )
    const read = createDocumentBatchReader(source, registry)

    const settled = await read([
      { where: { $id: 'a' } },
      { where: { $id: 'c' }, expand: ['$ancestors'] },
      { where: { $id: 'b' } },
    ])

    expect(
      settled.map((result) =>
        result.status === 'fulfilled'
          ? result.value.items.map((item) => item.id)
          : null,
      ),
    ).toEqual([['a'], ['c'], ['b']])
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect([variables(0).ancestors, variables(1).ancestors]).toEqual([
      false,
      true,
    ])
  })
})
