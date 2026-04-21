import { createPageDocument } from '@rblocks/core/cms'
import * as Y from 'yjs'

import { schemaRegistry } from './registry'

export function createExampleDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })

  const sectionId = doc.addNode('root', 'section', {
    title: 'Hello Blocks',
  })

  doc.addNode(`${sectionId}:children`, 'text', {
    content: 'This is the first paragraph rendered from the dist bundle.',
  })

  doc.addNode(`${sectionId}:children`, 'text', {
    content: 'And this is the second one. Styles and types are working!',
  })

  return { ydoc, doc }
}
