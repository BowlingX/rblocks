import { createPageDocument } from '@rblocks/core/cms'
import { makeYDoc } from '@rblocks/core/yjs'

import { DEMO_DOCUMENT_ID } from './demo-ids'
import { demoDocumentTypes, demoSchemas } from './registry'

export function createDemoDocument(name: string) {
  const document = createPageDocument({
    ydoc: makeYDoc(),
    registry: demoSchemas,
    type: 'page',
    documentId: DEMO_DOCUMENT_ID,
    documentTypeRegistry: demoDocumentTypes,
  })
  document.setName(name)
  document.undoManager.clear()
  return document
}
