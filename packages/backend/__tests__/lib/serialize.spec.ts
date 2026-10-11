import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { serializeFromBinary } from '#lib/serialize.js'

test('stores richtext meta fields as ProseMirror JSON', () => {
  const ydoc = new Y.Doc()
  const fields = new Y.Map<unknown>()
  ydoc.getMap<unknown>('meta').set('type', 'page')
  ydoc.getMap<unknown>('meta').set('fields', fields)
  const body = new Y.XmlFragment()
  fields.set('body', body)
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, [new Y.XmlText('Hello')])
  body.insert(0, [paragraph])

  const { metadata } = serializeFromBinary(
    Buffer.from(Y.encodeStateAsUpdate(ydoc)),
  )

  expect(metadata).toMatchObject({
    type: 'page',
    fields: {
      body: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
        ],
      },
    },
  })
})
