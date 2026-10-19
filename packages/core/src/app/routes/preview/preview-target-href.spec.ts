import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { defineCollection } from '#schema/collection.js'

import { previewTargetHref } from './preview-target-href.js'

function sourceOf(...responses: unknown[]) {
  const fetchFn = vi.fn<typeof fetch>(async () =>
    Response.json({ data: responses.shift() }),
  )
  return {
    source: { endpoint: 'http://cms/api/graphql', fetchFn },
    variables: (call = 0) =>
      JSON.parse(String(fetchFn.mock.calls[call]?.[1]?.body)).variables,
  }
}
const pages = (type: string | null, data: unknown, slugPath = 'about') => ({
  documentItemsBatch: [{ items: [{ rowId: 'page', type, data, slugPath }] }],
})

describe('site preview destinations', () => {
  it.each([
    [null, null],
    ['removed-type', {}],
    ['page', { title: 42 }],
  ])(
    'opens routable pages independently of their metadata: %s',
    async (type, data) => {
      const { source } = sourceOf(pages(type as string | null, data))
      expect(
        await previewTargetHref(source, { documentId: 'page' }, false),
      ).toBe('/about')
    },
  )

  it('uses the draft context and configured URL resolver, then resolves live independently', async () => {
    const { source, variables } = sourceOf(
      pages(null, null, 'new-path'),
      pages(null, null, 'old-path'),
    )
    const context = { at: '2030-01-01T00:00:00Z', variants: [] }
    const resolve = vi.fn(({ slugPath }) => `/pages/${slugPath}`)
    expect(
      await previewTargetHref(
        source,
        { documentId: 'page' },
        false,
        context,
        resolve,
      ),
    ).toBe('/pages/new-path')
    expect(variables()).toMatchObject({
      published: false,
      queries: [
        { filter: { $id: 'page' }, fields: [], context: { at: context.at } },
      ],
    })
    expect(
      await previewTargetHref(
        source,
        { documentId: 'page' },
        true,
        context,
        resolve,
      ),
    ).toBe('/pages/old-path')
    expect(variables(1)).toMatchObject({
      published: true,
      queries: [{ context: { at: null, variants: null } }],
    })
  })

  it('does not manufacture a URL for a page absent from the selected state', async () => {
    const { source } = sourceOf({ documentItemsBatch: [{ items: [] }] })
    expect(
      await previewTargetHref(source, { documentId: 'page' }, true),
    ).toBeNull()
  })

  it('uses a collection item’s saved draft and live slug, and handles unpublished items', async () => {
    const collection = defineCollection({
      name: 'posts',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: z.string(), slug: z.string() }),
      previewUrl: ({ data }) => `/blog/${encodeURIComponent(data.slug)}`,
    })
    const item = {
      rowId: 'post',
      revision: 1,
      status: 'published',
      draftData: { title: 'Draft title', slug: 'draft slug' },
      liveData: { title: 'Live title', slug: 'live-slug' },
    }
    const { source, variables } = sourceOf(
      { collectionItemsList: [item] },
      { collectionItemsList: [item] },
      { collectionItemsList: [] },
    )
    const target = { collection, itemId: 'post' }
    expect(await previewTargetHref(source, target, false)).toBe(
      '/blog/draft%20slug',
    )
    expect(variables()).toMatchObject({
      collection: 'posts',
      published: false,
      filter: { $id: 'post' },
    })
    expect(await previewTargetHref(source, target, true)).toBe(
      '/blog/live-slug',
    )
    expect(variables(1).published).toBe(true)
    expect(await previewTargetHref(source, target, true)).toBeNull()
  })
})
