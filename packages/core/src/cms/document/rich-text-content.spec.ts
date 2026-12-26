import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '#cms/__tests__/fixtures.js'

import { createPageDocument } from './create-page-document.js'
import { nodeMapProps } from './node-map.js'
import { openNodeTree } from './remap-subtree.js'
import { richTextContent } from './rich-text-content.js'

function embeddingFragment() {
  const text = new Y.XmlText()
  text.insert(0, 'Hello', { link: { document: { id: 'home' } } })
  text.insertEmbed(5, new Y.Map([['id', 'embedded']]))
  const fragment = new Y.XmlFragment()
  fragment.insert(0, [text])
  return fragment
}

describe('richTextContent', () => {
  it('keeps the values of marks and what is embedded as plain data', () => {
    const fragment = embeddingFragment()
    new Y.Doc().getMap('props').set('content', fragment)

    expect(richTextContent(fragment)).toEqual([
      [
        {
          insert: 'Hello',
          attributes: { link: { document: { id: 'home' } } },
        },
        { insert: { id: 'embedded' } },
      ],
    ])
  })

  it('lets a page open whose text embeds a shared type', () => {
    const ydoc = new Y.Doc()
    const doc = createPageDocument({ ydoc, registry: testRegistry })
    const id = doc.addNode('root', 'text', { content: '' })
    const { values } = openNodeTree(ydoc)
    nodeMapProps(values.get(id)!)!.set('content', embeddingFragment())
    const other = new Y.Doc()
    Y.applyUpdate(other, Y.encodeStateAsUpdate(ydoc))

    const page = createPageDocument({ ydoc: other, registry: testRegistry })

    expect(page.getChildren('root')).toEqual([id])
  })
})
