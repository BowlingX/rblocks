import type { ReactNode } from 'react'

import type { ApolloClient } from '@apollo/client'

import { renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { createCmsCache } from '#cms/apollo'
import { type SchemaRegistry, createPageDocument } from '#cms/document.js'
import { asset, assetMarker } from '#fields'
import { defineComponent, field } from '#schema'

import { AssetRecordsContext } from './asset-records-context.js'
import { createAssetRecords } from './asset-records.js'
import { useReferencesReady } from './use-references-ready.js'

const registry = {
  card: defineComponent({
    type: 'card',
    props: field.object({
      image: asset({ label: 'Image' }),
      body: field.richtext({ label: 'Body', assets: {} }),
    }),
    defaultValues: () => ({ image: null }),
  }),
} satisfies SchemaRegistry

const ids = {
  field: '00000000-0000-4000-8000-000000000001',
  richtext: '00000000-0000-4000-8000-000000000002',
}

function cardDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  doc.addNode('root', 'card', {
    image: assetMarker(ids.field, 'image'),
    body: {
      type: 'doc',
      content: [{ type: 'asset', attrs: { id: ids.richtext, kind: 'image' } }],
    },
  })
  return doc
}

function recordsOf(query: ApolloClient['query']) {
  return createAssetRecords({
    query,
    cache: createCmsCache(),
  } as unknown as ApolloClient)
}

function renderGate(
  query: ApolloClient['query'],
  records = recordsOf(query),
  doc = cardDocument(),
  renders: boolean[] = [],
) {
  const useGate = () => {
    const ready = useReferencesReady(doc)
    renders.push(ready)
    return ready
  }
  return renderHook(useGate, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AssetRecordsContext value={records}>{children}</AssetRecordsContext>
    ),
  })
}

it('covers field and richtext assets of a document with one request', async () => {
  const query = vi.fn(async () => ({ data: { assetPreviews: [] } }))

  const { result } = renderGate(query as never)
  expect(result.current).toBe(false)

  await waitFor(() => expect(result.current).toBe(true))
  expect(query).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ variables: { ids: [ids.field, ids.richtext] } }),
  )
})

it('opens the gate when the load fails', async () => {
  const query = vi.fn(() => Promise.reject(new Error('offline')))

  const { result } = renderGate(query as never)

  await waitFor(() => expect(result.current).toBe(true))
})

it('is ready on the first render once the records are held', async () => {
  const query = vi.fn(async () => ({ data: { assetPreviews: [] } }))
  const records = recordsOf(query as never)
  const doc = cardDocument()
  const first = renderGate(query as never, records, doc)
  await waitFor(() => expect(first.result.current).toBe(true))
  first.unmount()

  const renders: boolean[] = []
  renderGate(query as never, records, doc, renders)

  expect(renders[0]).toBe(true)
})
