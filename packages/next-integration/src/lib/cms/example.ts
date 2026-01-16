import type * as Y from 'yjs';
import { createPageDocument } from './document';
import { schemaRegistry } from './registry';

export function createExampleDocument(ydoc?: Y.Doc | null) {
  if (!ydoc) {
    return {};
  }
  // only create our example when not initialized yet
  if (ydoc.getMap('structure').has('root')) {
    const doc = createPageDocument({ ydoc, registry: schemaRegistry });

    return { ydoc, doc };
  }

  const doc = createPageDocument({ ydoc, registry: schemaRegistry });

  // Add a stack to root - uses defaults from schema, override what you need
  const stackId = doc.addNode('root', 'stack', {
    gap: 16,
    direction: 'vertical',
  });

  // Get the slot node id
  const slotId = `${stackId}:children`;

  // Add text nodes - simpler API, no need to pass schema
  doc.addNode(slotId, 'text', { tag: 'h1', content: 'This is the headline' });
  doc.addNode(slotId, 'text', { tag: 'p', content: 'Some content' });
  doc.addNode(slotId, 'text', { tag: 'p', content: 'Some other content' });

  const anotherStackId = doc.addNode('root', 'stack', {
    direction: 'vertical',
    gap: 32,
  });
  const anotherSlot = `${anotherStackId}:children`;

  doc.addNode(anotherSlot, 'text', {
    tag: 'h1',
    content: 'This is the headline',
  });

  return { ydoc, doc };
}
