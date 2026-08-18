import { createPageDocument } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import { readMetadata } from './read-live.js'

const registry = {
  hero: {
    type: 'hero' as const,
    props: z.object({ title: z.string().default('') }),
    externalFields: [],
  },
}

function makeDoc() {
  return createPageDocument({ ydoc: new Y.Doc(), registry })
}

describe('readMetadata', () => {
  it('reports null before anything writes metadata', () => {
    expect(readMetadata(makeDoc())).toBeNull()
  })

  it('does not materialise the fields map just by reading', () => {
    // Reading must not dirty the room: the write would sync to every editor as a change nobody made.
    const doc = makeDoc()
    readMetadata(doc)
    expect(doc.getMetaFields()).toBeNull()
  })

  it('returns what set_document_meta wrote', () => {
    const doc = makeDoc()
    const fields = doc.getMetaFieldsProxy() as Record<string, unknown>
    fields['title'] = 'Discover Greece'
    fields['noIndex'] = false
    expect(readMetadata(doc)).toEqual({
      title: 'Discover Greece',
      noIndex: false,
    })
  })
})
