import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '#cms/__tests__/fixtures.js'

import { createPageDocument } from './create-page-document.js'
import { type PropsMap, nodeMapProps } from './node-map.js'
import {
  isSubtreeDocCurrent,
  openNodeTree,
  rewriteSubtreeDoc,
  writeSubtreeDoc,
} from './remap-subtree.js'

function richText(text: Y.XmlText, fit = 'cover') {
  const asset = new Y.XmlElement('asset')
  asset.setAttribute('image', { fit } as never)
  const fragment = new Y.XmlFragment()
  fragment.insert(0, [text, asset])
  return fragment
}

function linkTo(id: string) {
  const text = new Y.XmlText()
  text.insert(0, 'Hello', { link: { document: { id } } })
  return text
}

describe('a copy of a node in a document of its own', () => {
  let doc: ReturnType<typeof createPageDocument<typeof testRegistry>>
  let stackId: string
  let slotId: string
  let firstId: string
  let copy: Y.Doc

  const source = () => openNodeTree(doc.ydoc)
  const isCurrent = () => isSubtreeDocCurrent(copy, source(), stackId)

  function copiedTexts() {
    const page = createPageDocument({ ydoc: copy, registry: testRegistry })
    return page
      .getChildren('root')
      .map((id) =>
        page
          .getChildren(`${id}:children`)
          .map((childId) => page.getNodeProps(childId)),
      )
  }

  beforeEach(() => {
    doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
    stackId = doc.addNode('root', 'stack', { gap: 1 })
    slotId = `${stackId}:children`
    firstId = doc.addNode(slotId, 'text', { content: 'First' })
    doc.addNode(slotId, 'text', { content: 'Second' })
    copy = new Y.Doc()
    writeSubtreeDoc(copy, source(), stackId)
  })

  it('stays current while only the rest of the page changes', () => {
    const elsewhere = doc.addNode('root', 'text', { content: 'Elsewhere' })
    doc.moveNodeRelativeTo(stackId, elsewhere, 'after')

    expect(isCurrent()).toBe(true)
  })

  it.each([
    [
      'a changed field',
      () => doc.setNodeField(firstId, 'content', 'Changed'),
      ['Changed', 'Second'],
    ],
    [
      'an added node',
      () => doc.addNode(slotId, 'text', { content: 'Third' }),
      ['First', 'Second', 'Third'],
    ],
    ['a deleted node', () => doc.deleteNode(firstId), ['Second']],
    [
      'a new order',
      () => source().tree.setNodeOrderToEnd(firstId),
      ['Second', 'First'],
    ],
  ])('takes over %s', (_, change, texts) => {
    change()
    expect(isCurrent()).toBe(false)

    rewriteSubtreeDoc(copy, source(), stackId)

    expect(isCurrent()).toBe(true)
    expect(copiedTexts()).toMatchObject([texts.map((content) => ({ content }))])
  })

  it('takes over a name', () => {
    doc.setNodeName(firstId, 'Intro')
    expect(isCurrent()).toBe(false)
  })

  describe('with rich text', () => {
    let props: PropsMap

    beforeEach(() => {
      props = nodeMapProps(source().values.get(firstId)!)!
      props.set('content', richText(linkTo('home')))
      rewriteSubtreeDoc(copy, source(), stackId)
    })

    it('stays current while the text says the same', () => {
      expect(isCurrent()).toBe(true)

      const fragment = props.get('content') as Y.XmlFragment
      const text = fragment.get(0) as Y.XmlText
      text.format(1, 2, { bold: true })
      expect(isCurrent()).toBe(false)
      text.format(1, 2, { bold: null })
      expect(isCurrent()).toBe(true)
    })

    it.each([
      ['a link to another page', () => richText(linkTo('about'))],
      ['the options of an image', () => richText(linkTo('home'), 'contain')],
    ])('takes over %s', (_, content) => {
      props.set('content', content())
      expect(isCurrent()).toBe(false)

      rewriteSubtreeDoc(copy, source(), stackId)

      expect(isCurrent()).toBe(true)
    })
  })
})
