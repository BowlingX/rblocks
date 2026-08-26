import { createPageDocument } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { heroRegistry } from '#edit/__fixtures__/registry.js'

import { readLiveFields } from './live-document.js'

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
})
