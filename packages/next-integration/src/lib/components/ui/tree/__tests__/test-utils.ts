import * as Y from 'yjs';
import { z } from 'zod';
import { createPageDocument, type SchemaRegistry } from '@/lib/cms/document';
import { defineComponent } from '@/lib/schema/cms';

/**
 * Simple test schema registry for tree tests
 */
export const testRegistry = {
  Container: defineComponent({
    type: 'Container',
    props: z.object({
      label: z.string(),
    }),
    slots: { children: {} },
    defaultValues: () => ({ label: 'Container' }),
  }),
  Text: defineComponent({
    type: 'Text',
    props: z.object({
      content: z.string(),
    }),
    defaultValues: () => ({ content: 'Text' }),
  }),
} satisfies SchemaRegistry;

export type TestRegistry = typeof testRegistry;

/**
 * Create a test page document with optional initial tree structure
 */
export function createTestDocument() {
  const ydoc = new Y.Doc();
  return createPageDocument({
    ydoc,
    registry: testRegistry,
  });
}

export type TestDocument = ReturnType<typeof createTestDocument>;

/**
 * Create a tree structure for testing:
 * root
 *   ├── node-1 (Container: "A")
 *   │   ├── node-1-1 (Text: "A1")
 *   │   └── node-1-2 (Text: "A2")
 *   ├── node-2 (Container: "B")
 *   │   └── node-2-1 (Container: "B1")
 *   │       └── node-2-1-1 (Text: "B1-deep")
 *   └── node-3 (Text: "C")
 */
export function createTestTree(doc: TestDocument) {
  // Add root-level nodes
  doc.ydoc.transact(() => {
    // Node 1 with children
    doc.tree.createNode('root', 'node-1', null);
    const node1Map = new Y.Map<unknown>([
      ['type', 'Container'],
      ['props', new Y.Map<unknown>([['label', 'A']])],
    ]);
    doc.ydoc.getMap('values').set('node-1', node1Map);

    doc.tree.createNode('node-1', 'node-1-1', null);
    const node11Map = new Y.Map<unknown>([
      ['type', 'Text'],
      ['props', new Y.Map<unknown>([['content', 'A1']])],
    ]);
    doc.ydoc.getMap('values').set('node-1-1', node11Map);

    doc.tree.createNode('node-1', 'node-1-2', null);
    const node12Map = new Y.Map<unknown>([
      ['type', 'Text'],
      ['props', new Y.Map<unknown>([['content', 'A2']])],
    ]);
    doc.ydoc.getMap('values').set('node-1-2', node12Map);

    // Node 2 with nested children
    doc.tree.createNode('root', 'node-2', null);
    const node2Map = new Y.Map<unknown>([
      ['type', 'Container'],
      ['props', new Y.Map<unknown>([['label', 'B']])],
    ]);
    doc.ydoc.getMap('values').set('node-2', node2Map);

    doc.tree.createNode('node-2', 'node-2-1', null);
    const node21Map = new Y.Map<unknown>([
      ['type', 'Container'],
      ['props', new Y.Map<unknown>([['label', 'B1']])],
    ]);
    doc.ydoc.getMap('values').set('node-2-1', node21Map);

    doc.tree.createNode('node-2-1', 'node-2-1-1', null);
    const node211Map = new Y.Map<unknown>([
      ['type', 'Text'],
      ['props', new Y.Map<unknown>([['content', 'B1-deep']])],
    ]);
    doc.ydoc.getMap('values').set('node-2-1-1', node211Map);

    // Node 3 (leaf)
    doc.tree.createNode('root', 'node-3', null);
    const node3Map = new Y.Map<unknown>([
      ['type', 'Text'],
      ['props', new Y.Map<unknown>([['content', 'C']])],
    ]);
    doc.ydoc.getMap('values').set('node-3', node3Map);
  });

  return doc;
}

/**
 * Get node label for testing
 */
export function getNodeLabel(doc: TestDocument, nodeId: string): string {
  const node = doc.getNode(nodeId);
  if (!node) return nodeId;
  if (node.type === 'Container') {
    return (node.props?.label as string) ?? nodeId;
  }
  if (node.type === 'Text') {
    return (node.props?.content as string) ?? nodeId;
  }
  return nodeId;
}
