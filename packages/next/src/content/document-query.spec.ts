import type { ExternalFieldMeta } from '@rblocks/core/schema'

import { documentsCacheTag } from '@rblocks/core/content'
import { documentQuery, linkMarker } from '@rblocks/core/fields'
import {
  defineComponent,
  defineDocument,
  field,
  getFieldMeta,
} from '@rblocks/core/schema'
import { cacheTag } from 'next/cache'
import { describe, expect, it, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { documentQueryResolver } from './document-query.js'

const read = vi.fn()

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('../server.js', () => ({
  serviceTokenClient: () => ({
    getAccessToken: async () => 'token',
    invalidate: vi.fn(),
  }),
}))
vi.mock('@rblocks/core/content', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createDocumentBatchReader: () => read,
}))

const pageMeta = field.object({ description: field.string() })
const pages = documentQuery({ page: pageMeta }, { editable: { parent: true } })
const config = (getFieldMeta(pages) as ExternalFieldMeta).resolverConfig as {
  first: number
}
const parent = '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee'

registerApp({
  id: 'document-query',
  schemaRegistry: {
    subpages: defineComponent({
      type: 'subpages',
      props: field.object({ pages }),
    }),
  },
  documentTypeRegistry: {
    page: defineDocument({ type: 'page', meta: pageMeta }),
  },
  resolve: vi.fn(async () => []),
  onDegraded: vi.fn(),
} as unknown as App)

describe('documentQueryResolver', () => {
  it('reads declared document fields live under the document listings tag', async () => {
    read.mockResolvedValueOnce([
      { status: 'fulfilled', value: { items: [], nextCursor: null } },
    ])
    const results = await documentQueryResolver('document-query').adapter(
      [
        { value: { parent: linkMarker(parent, 'about') }, config },
        { value: {}, config: { ...config, first: 500 } },
      ],
      { signal: new AbortController().signal },
    )
    expect(results).toEqual([
      { items: [], nextCursor: null },
      { $resolveError: 'The app declares no such document field' },
    ])
    expect(read).toHaveBeenCalledWith([
      expect.objectContaining({ where: { $type: 'page', $parent: parent } }),
    ])
    expect(cacheTag).toHaveBeenCalledWith(documentsCacheTag())
  })
})
