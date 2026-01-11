import * as Y from 'yjs'
import { createPageDocument } from './document'
import { schemaRegistry } from './registry'

export function createExampleDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })

  // Add a stack to root - uses defaults from schema, override what you need
  const stackId = doc.addNode('root', 'stack', {
    gap: 16,
    direction: 'vertical',
  })

  // Get the slot node id
  const slotId = `${stackId}:children`

  // Add text nodes - simpler API, no need to pass schema
  doc.addNode(slotId, 'text', { tag: 'h1', content: 'This is the headline' })
  doc.addNode(slotId, 'text', { tag: 'p', content: 'Some content' })
  doc.addNode(slotId, 'text', { tag: 'p', content: 'Some other content' })

  return { ydoc, doc }
}
