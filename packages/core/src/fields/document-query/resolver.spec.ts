import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import type { DocumentQuery } from '#content/documents/page-reader.js'
import type { ExternalFieldMeta } from '#schema/types.js'

import { createDocumentBatchReader } from '#content/documents/batch.js'
import { defineCollection } from '#schema/collection.js'
import { defineDocument } from '#schema/document.js'
import { field } from '#schema/fields/index.js'
import { resolveErrorOf } from '#schema/resolvers.js'
import { getFieldMeta } from '#schema/schema-utils.js'

import type { DocumentListConfig } from './config.js'

import { linkMarker } from '../link/helpers.js'
import { itemReference } from '../reference/helpers.js'
import { reference } from '../reference/reference.js'
import { documentQuery } from './document-query.js'
import {
  createDocumentResolver,
  createEditorDocumentResolver,
  type DocumentResolverOptions,
} from './resolver.js'

const emptyPages = vi.fn(async (queries: readonly DocumentQuery[]) =>
  queries.map(() => ({
    status: 'fulfilled' as const,
    value: { items: [], nextCursor: null },
  })),
)

vi.mock('#content/documents/batch.js', () => ({
  createDocumentBatchReader: vi.fn(() => emptyPages),
}))

const regions = defineCollection({
  name: 'regions',
  titleField: 'name',
  publicRead: true,
  parentField: 'parent',
  fields: z.object({
    name: field.string(),
    parent: reference('regions', { index: true }),
  }),
})

const pageMeta = z.object({ description: field.string() })
const postMeta = z.object({
  description: field.string(),
  date: field.datetime({ index: true }),
  region: reference(regions, { index: true }),
})
const documentTypes = {
  page: defineDocument({ type: 'page', meta: pageMeta }),
  post: defineDocument({ type: 'post', meta: postMeta }),
}

const [parent, region, variant] = [
  '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
  '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
  '01a12fcb-f7e1-76aa-999c-2514298e86bb',
]

const configOf = (schema: z.ZodType) =>
  (getFieldMeta(schema) as ExternalFieldMeta)
    .resolverConfig as DocumentListConfig

const subpages = configOf(
  documentQuery(
    { page: pageMeta },
    { editable: { parent: true, descendants: true } },
  ),
)
const listings = configOf(
  documentQuery(
    { page: pageMeta, post: postMeta },
    {
      fields: ['description'],
      editable: {
        direction: true,
        types: { post: { where: ['region'], orderBy: ['date', '$name'] } },
      },
    },
  ),
)

const atParent = linkMarker(parent, 'about')

function setup(options: Partial<DocumentResolverOptions> = {}) {
  const read = vi.fn<DocumentResolverOptions['read']>(emptyPages)
  const resolver = createDocumentResolver({
    documentTypes: () => documentTypes,
    read,
    props: { resolve: vi.fn() },
    declared: () => true,
    ...options,
  })
  return {
    run: (inputs: unknown[]) =>
      resolver.adapter(inputs, { signal: new AbortController().signal }),
    read,
    queries: () => read.mock.calls.flatMap(([queries]) => queries),
  }
}

describe('createDocumentResolver', () => {
  it('lists the pages directly below the picked parent, or every page below it', async () => {
    const { run, queries } = setup()
    await run([
      { value: { parent: atParent }, config: subpages },
      { value: { parent: atParent, descendants: true }, config: subpages },
    ])
    expect(queries().map((query) => query.where)).toEqual(
      expect.arrayContaining([
        { $type: 'page', $parent: parent },
        { $type: 'page', $within: parent, $id: { ne: parent } },
      ]),
    )
  })

  it('leaves a list without a picked parent empty on the site and asks editors for one', async () => {
    const site = setup()
    const editor = setup({ askForParent: true })
    const input = { value: { descendants: true }, config: subpages }
    expect(await site.run([input])).toEqual([{ items: [], nextCursor: null }])
    expect(site.read).not.toHaveBeenCalled()
    expect(resolveErrorOf((await editor.run([input]))[0])).toBe(
      'Pick a parent page',
    )
  })

  it('reads the stored type with the filters and orders editors may change for it', async () => {
    const { run, queries } = setup()
    await run([
      {
        value: {
          type: 'post',
          where: { region: [itemReference('regions', region)] },
          orderBy: 'date',
          direction: 'desc',
        },
        config: listings,
      },
      { value: { type: 'unknown', orderBy: 'date' }, config: listings },
    ])
    expect(queries()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fields: ['description'],
          where: { $type: 'post', region: { within: [region] } },
          orderBy: 'date',
          direction: 'desc',
        }),
        expect.objectContaining({
          where: { $type: 'page' },
          orderBy: undefined,
          direction: 'asc',
        }),
      ]),
    )
  })

  it('refuses configs the app does not declare', async () => {
    const { run, read } = setup({ declared: () => false })
    const [result] = await run([{ value: {}, config: listings }])
    expect(resolveErrorOf(result)).toBe(
      'The app declares no such document field',
    )
    expect(read).not.toHaveBeenCalled()
  })

  it('reads drafts in the editor with the open variant pinned', async () => {
    const resolver = createEditorDocumentResolver({
      documentTypes,
      source: { endpoint: 'https://cms.test/graphql' },
      props: { resolve: vi.fn() },
      context: { variants: [variant] },
    })
    await resolver.adapter(
      [{ value: { parent: atParent }, config: subpages }],
      {
        signal: new AbortController().signal,
      },
    )
    expect(createDocumentBatchReader).toHaveBeenCalledWith(
      expect.anything(),
      documentTypes,
      { drafts: true },
    )
    expect(emptyPages).toHaveBeenLastCalledWith([
      expect.objectContaining({ context: { variants: [variant] } }),
    ])
  })
})
