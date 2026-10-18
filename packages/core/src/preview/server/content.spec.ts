import { afterEach, describe, expect, test, vi } from 'vitest'
import * as z from 'zod'

import { defineCollection, defineDocument, field } from '#schema'

import { PreviewAccessError, type PreviewSession } from '../index.js'
import { createPreviewRuntime } from './content.js'

const session: PreviewSession = {
  accessToken: 'editor-preview-token',
  identity: {
    kind: 'editor',
    subject: 'editor',
    site: 'https://site.test',
    expiresAt: 2_000_000_000,
  },
  context: {
    at: '2030-01-01T00:00:00Z',
    variants: ['10000000-0000-4000-8000-000000000001'],
  },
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
    session,
    endpoint: 'https://backend.test/api/graphql',
    collections,
    documentTypeRegistry,
    schemaRegistry: {},
    resolve: async () => [],
  })
  const variables = () =>
    fetchFn.mock.calls.map(
      ([, init]) => JSON.parse(String(init?.body)).variables,
    )
  return { runtime, fetchFn, variables }
}

afterEach(() => vi.unstubAllGlobals())

describe('request-bound preview content', () => {
  test('uses draft authorization and no-store for document find/get/count/iterate with the shared variant context', async () => {
    const { runtime, variables, fetchFn } = fixture()
    await runtime.content.documents.find({ fields: ['title'] })
    await runtime.content.documents.get('20000000-0000-4000-8000-000000000001')
    expect(await runtime.content.documents.count()).toBe(7)
    await Array.fromAsync(runtime.content.documents.iterate())
    for (const variable of variables()) {
      expect(variable.published).toBe(false)
      expect(variable.context ?? variable.queries[0].context).toEqual(
        session.context,
      )
    }
    for (const [, init] of fetchFn.mock.calls) {
      expect(init?.cache).toBe('no-store')
      expect(new Headers(init?.headers).get('authorization')).toBe(
        'Bearer editor-preview-token',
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

  test('expires with real time and refuses a backend-revoked token without falling back to service credentials', async () => {
    const { runtime, fetchFn } = fixture()
    fetchFn.mockResolvedValueOnce(
      Response.json({
        errors: [
          {
            message: 'Session revoked',
            extensions: { code: 'UNAUTHENTICATED' },
          },
        ],
      }),
    )
    await expect(runtime.content.documents.find()).rejects.toBeInstanceOf(
      PreviewAccessError,
    )
    expect(fetchFn).toHaveBeenCalledOnce()
    await expect(
      runtime.content.collections.posts.find(),
    ).rejects.toBeInstanceOf(PreviewAccessError)
    expect(fetchFn).toHaveBeenCalledOnce()
    const expired = createPreviewRuntime({
      session: { ...session, identity: { ...session.identity, expiresAt: 1 } },
      endpoint: 'https://backend.test/api/graphql',
      collections,
      documentTypeRegistry,
      schemaRegistry: {},
      resolve: async () => [],
    })
    await expect(expired.content.documents.count()).rejects.toBeInstanceOf(
      PreviewAccessError,
    )
    expect(fetchFn).toHaveBeenCalledOnce()
  })
})
