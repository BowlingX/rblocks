import { expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  REFERENCE_KINDS,
  collectMarkerKeys,
  collectSymbolRefs,
  referenceKey,
  serializeDocument,
  serializeMetaFields,
} from '#cms/static/serialize.js'
import { asset, assetMarker, linkMarker } from '#fields'
import { defineComponent, field } from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'

const cardSchema = defineComponent({
  type: 'card',
  props: field.object({
    image: asset({ label: 'Image' }),
    gallery: field.array(asset({ label: 'Item' }), { label: 'Gallery' }),
    body: field.richtext({ label: 'Body', assets: {} }),
  }),
  defaultValues: () => ({ image: null, gallery: [] }),
})

const registry = { card: cardSchema } satisfies SchemaRegistry

const ids = {
  field: '00000000-0000-4000-8000-000000000001',
  list: '00000000-0000-4000-8000-000000000002',
  meta: '00000000-0000-4000-8000-000000000003',
  richtext: '00000000-0000-4000-8000-000000000004',
  linked: '00000000-0000-4000-8000-000000000005',
  symbol: '00000000-0000-4000-8000-000000000006',
}

const body = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'linked',
          marks: [
            {
              type: 'link',
              attrs: {
                kind: 'document',
                document: linkMarker(ids.linked, '/linked'),
              },
            },
          ],
        },
      ],
    },
    { type: 'asset', attrs: { id: ids.richtext, kind: 'image' } },
  ],
}

function indexedKeys(doc: ReturnType<typeof createPageDocument>) {
  return REFERENCE_KINDS.flatMap((kind) =>
    doc.references.ids(kind).map((id) => referenceKey(kind, id)),
  ).toSorted()
}

function serializedKeys(doc: ReturnType<typeof createPageDocument>) {
  const content = serializeDocument(doc)
  const keys = new Set(
    collectSymbolRefs(content.root).map((id) => referenceKey('symbol', id)),
  )
  collectMarkerKeys(content, keys)
  collectMarkerKeys(serializeMetaFields(doc), keys)
  return [...keys].toSorted()
}

it('indexes the keys the serialized document and metadata carry', () => {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const cardId = doc.addNode('root', 'card', {
    image: assetMarker(ids.field, 'image'),
    gallery: [assetMarker(ids.list, 'image')],
    body,
  })
  doc.addSymbolRef('root', ids.symbol)
  doc.getMetaFieldsProxy()['ogImage'] = assetMarker(ids.meta, 'image')

  expect(indexedKeys(doc)).toEqual([
    `asset:${ids.field}`,
    `asset:${ids.list}`,
    `asset:${ids.meta}`,
    `asset:${ids.richtext}`,
    `link:${ids.linked}`,
    `symbol:${ids.symbol}`,
  ])
  expect(indexedKeys(doc)).toEqual(serializedKeys(doc))
  expect(doc.references.owners(`asset:${ids.field}`)).toEqual(new Set([cardId]))

  doc.deleteNode(cardId)

  expect(indexedKeys(doc)).toEqual([
    `asset:${ids.meta}`,
    `symbol:${ids.symbol}`,
  ])
})

it('indexes markers inside raw Yjs types the proxy passes through', () => {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const cardId = doc.addNode('root', 'card', {})
  const legacy = new Y.Array<unknown>()
  legacy.push([assetMarker(ids.list, 'image'), new Y.Text('note')])
  const props = doc.getNodeProps(cardId) as Record<string, unknown>
  props['legacy'] = legacy

  expect(
    createPageDocument({ ydoc, registry }).references.ids('asset'),
  ).toEqual([ids.list])
})
