import type { Faker } from '@faker-js/faker'

import { encodeBlankDocBase64 } from '@rblocks/core/cms'
import { createPageDocument } from '@rblocks/core/cms/document.js'
import { makeYDoc } from '@rblocks/core/yjs'
import { documentTypeRegistry } from '@rblocks/next-integration/cms/document-types'
import { schemaRegistry } from '@rblocks/next-integration/cms/schema-registry'
import * as Y from 'yjs'

export type SeedDocument = ReturnType<
  typeof createPageDocument<typeof schemaRegistry>
>

type DocumentType = 'page' | 'symbol'

/** Builds a document through the editor's own document API and returns its Yjs update. */
export function buildDocument(
  documentId: string,
  type: DocumentType,
  faker: Faker,
  fill: (doc: SeedDocument) => void,
) {
  using ydoc = makeYDoc()
  ydoc.clientID = faker.number.int({ min: 1, max: 2 ** 31 - 1 })
  using doc = createPageDocument({
    ydoc,
    registry: schemaRegistry,
    type,
    documentId,
    documentTypeRegistry,
  })
  fill(doc)
  return Buffer.from(Y.encodeStateAsUpdate(ydoc))
}

const blank = new Map<DocumentType, string>()

/** What the editor creates a new document from. */
export function blankDocument(type: DocumentType) {
  let encoded = blank.get(type)
  if (!encoded) {
    encoded = encodeBlankDocBase64(type)
    blank.set(type, encoded)
  }
  return encoded
}
