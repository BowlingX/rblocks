import { createPageDocument } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { heroRegistry } from '#edit/__fixtures__/registry.js'
import { metadataRevision, nodeRevision } from '#edit/node-revision.js'

import { editContext } from './__fixtures__/edit-context.js'
import { readLiveFields, readLiveNodes } from './live-document.js'

function makeDoc() {
  return createPageDocument({ ydoc: new Y.Doc(), registry: heroRegistry })
}

describe('readLiveFields', () => {
  it('reports null before anything writes metadata', () => {
    expect(readLiveFields(makeDoc()).metadata).toBeNull()
  })

  it('does not materialise the fields map just by reading', () => {
    // Reading must not dirty the room: the write would sync to every editor as a change nobody made.
    const doc = makeDoc()
    readLiveFields(doc)
    expect(doc.getMetaFields()).toBeNull()
  })

  it('returns what set_document_meta wrote', () => {
    const doc = makeDoc()
    const fields = doc.getMetaFieldsProxy() as Record<string, unknown>
    fields['title'] = 'Discover Greece'
    fields['noIndex'] = false
    expect(readLiveFields(doc).metadata).toEqual({
      title: 'Discover Greece',
      noIndex: false,
    })
  })

  it('reports a `metadataRevision` only where the document has a type', () => {
    const typed = createPageDocument({
      ydoc: new Y.Doc(),
      registry: heroRegistry,
      type: 'page',
    })

    expect(readLiveFields(typed).metadataRevision).toBe(metadataRevision(typed))
    expect(readLiveFields(makeDoc())).not.toHaveProperty('metadataRevision')
  })
})

it('readLiveNodes adds parent and names once per id, and the revision of every component', () => {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: editContext().ctx.schemaRegistry,
  })
  const slider = doc.addNode('root', 'slider', {})
  const slides = `${slider}:slides`
  const [lead] = doc.getChildren(slides)
  doc.setNodeName(lead!, 'Lead')

  const read = readLiveNodes(doc, [slider, slider, lead!, slides])

  expect(read).toEqual({
    nodes: [
      expect.objectContaining({
        id: slider,
        parent: null,
        revision: nodeRevision(doc, slider),
      }),
      expect.objectContaining({
        id: lead,
        parent: slides,
        revision: nodeRevision(doc, lead!),
      }),
      expect.not.objectContaining({ revision: expect.anything() }),
    ],
    names: { [lead!]: 'Lead' },
  })
  expect(read.nodes[2]!.children[0]).toMatchObject({
    id: lead,
    revision: nodeRevision(doc, lead!),
  })
})
