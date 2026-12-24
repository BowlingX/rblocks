import { createPageDocument } from '@rblocks/core/cms/document.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

import { contentHash } from '#lib/content-hash.js'
import { serializePageDocument } from '#lib/serialize.js'

interface DocumentSeed {
  /** Yjs state to start from; null starts a blank document. */
  state: Buffer | null
  type: string | null
  properties: Record<string, unknown>
  /** Properties to set; one `properties` lacks is removed. */
  fields: readonly string[]
}

type PageDocument = ReturnType<typeof createPageDocument>

function setProperties(
  doc: PageDocument,
  { properties, fields }: Pick<DocumentSeed, 'properties' | 'fields'>,
) {
  if (fields.length === 0) return
  const stored = doc.getMetaFieldsProxy()
  for (const field of fields) {
    if (Object.hasOwn(properties, field)) stored[field] = properties[field]
    else delete stored[field]
  }
}

/** The first draft of a new document as the collaboration server would store it. */
export function seedDocument({ state, type, ...values }: DocumentSeed) {
  using ydoc = makeYDoc()
  if (state) Y.applyUpdate(ydoc, new Uint8Array(state))
  using doc = createPageDocument({
    ydoc,
    registry: {},
    ...(type ? { type } : {}),
  })
  setProperties(doc, values)
  const { staticDoc, refs, metadata } = serializePageDocument(doc)
  return {
    state: Buffer.from(Y.encodeStateAsUpdate(ydoc)),
    content: staticDoc,
    metadata,
    refs,
    hash: contentHash({ content: staticDoc, metadata }),
  }
}
