import { afterEach, describe, expect, test, vi } from 'vitest'
import * as z from 'zod'

import type { PreviewContext } from '#preview'

import { defineCollection, defineDocument, field } from '#schema'

import { createPreviewRuntime } from './content.js'
import { previewSource } from './source.js'

const context: PreviewContext = {
  at: '2030-01-01T00:00:00Z',
  variants: ['10000000-0000-4000-8000-000000000001'],
}
const collections = {
  posts: defineCollection({
    name: 'posts',
    titleField: 'title',
    fields: field.object({ title: field.string() }),
  }),
}
const documentTypeRegistry = {
  page: defineDocument({
    type: 'page',
    meta: z.object({ title: field.string() }),
  }),
}

function fixture() {
  let token = 'draft-token'
  const tokens = {
    getAccessToken: vi.fn(async () => token),
    invalidate: vi.fn(() => {
      token = 'renewed-draft-token'
    }),
  }
  const fetchFn = vi.fn<typeof fetch>(async () =>
    Response.json({
      data: {
        documentItemsBatch: [{ items: [] }],
        documentItemsCount: 7,
        collectionItemsList: [],
        collectionItemsCount: 3,
      },
    }),
  )
  vi.stubGlobal('fetch', fetchFn)
  const runtime = createPreviewRuntime({
    context,
    source: previewSource('https://backend.test/api/graphql', tokens),
    collections,
    documentTypeRegistry,
    declared: () => () => true,
    resolve: async () => [],
  })
  const variables = () =>
    fetchFn.mock.calls.map(
      ([, init]) => JSON.parse(String(init?.body)).variables,
    )
  return { runtime, fetchFn, variables, tokens }
}

afterEach(() => vi.unstubAllGlobals())

describe('request-bound preview content', () => {
  test('uses the draft token client and no-store for document find/get/count/iterate with the shared variant context', async () => {
    const { runtime, variables, fetchFn } = fixture()
    await runtime.content.documents.find({ fields: ['title'] })
    await runtime.content.documents.get('20000000-0000-4000-8000-000000000001')
    expect(await runtime.content.documents.count()).toBe(7)
    await Array.fromAsync(runtime.content.documents.iterate())
    for (const variable of variables()) {
      expect(variable.published).toBe(false)
      expect(variable.context ?? variable.queries[0].context).toEqual(context)
    }
    for (const [, init] of fetchFn.mock.calls) {
      expect(init?.cache).toBe('no-store')
      expect(new Headers(init?.headers).get('authorization')).toBe(
        'Bearer draft-token',
      )
    }
  })

  test('uses draft collection reads and counts and exposes no mutation methods', async () => {
    const { runtime, variables } = fixture()
    await runtime.content.collections.posts.find()
    expect(await runtime.content.collections.posts.count()).toBe(3)
    await Array.fromAsync(runtime.content.collections.posts)
    expect(variables().every((value) => value.published === false)).toBe(true)
    expect(runtime.content.collections.posts).not.toHaveProperty('create')
    expect(runtime.content.collections.posts).not.toHaveProperty('update')
    expect(runtime.content.collections.posts).not.toHaveProperty('delete')
  })

  test('reads each draft page and symbol once per request', async () => {
    const { runtime, fetchFn } = fixture()
    await Promise.all([
      runtime.page('about'),
      runtime.page('about'),
      runtime.symbol('about'),
    ])
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  test('renews a refused draft token through the site client', async () => {
    const { runtime, fetchFn } = fixture()
    fetchFn.mockResolvedValueOnce(
      Response.json({
        errors: [
          { message: 'Token revoked', extensions: { code: 'UNAUTHENTICATED' } },
        ],
      }),
    )
    await runtime.content.documents.find()
    expect(
      new Headers(fetchFn.mock.calls[1]?.[1]?.headers).get('authorization'),
    ).toBe('Bearer renewed-draft-token')
  })
})
