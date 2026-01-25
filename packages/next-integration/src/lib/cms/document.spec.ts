import { beforeEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { defineComponent, field } from '@/lib/schema/cms';
import { createPageDocument, type SchemaRegistry } from './document';

// Test schemas
const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
});

const stackSchema = defineComponent({
  type: 'stack',
  props: field.object({
    gap: field.number(),
  }),
  slots: {
    children: { label: 'Children' },
  },
});

const twoColumnsSchema = defineComponent({
  type: 'twoColumns',
  props: field.object({
    gap: field.string(),
  }),
  slots: {
    left: { label: 'Left' },
    right: { label: 'Right' },
  },
});

const testRegistry = {
  text: textSchema,
  stack: stackSchema,
  twoColumns: twoColumnsSchema,
} satisfies SchemaRegistry;

describe('PageDocument', () => {
  let ydoc: Y.Doc;

  beforeEach(() => {
    ydoc = new Y.Doc();
  });

  describe('moveNodeRelativeTo', () => {
    describe('slot validation', () => {
      it('should allow moving to a valid slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        // Create structure: root -> twoColumns -> (left slot, right slot)
        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        // Should not throw when moving to valid slot
        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'left');
        }).not.toThrow();

        // Verify the node was moved to the correct slot
        const leftSlotChildren = doc.getChildren(`${twoColId}:left`);
        expect(leftSlotChildren).toContain(textId);
      });

      it('should allow moving to another valid slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        // Move to right slot
        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'right');
        }).not.toThrow();

        const rightSlotChildren = doc.getChildren(`${twoColId}:right`);
        expect(rightSlotChildren).toContain(textId);
      });

      it('should throw when moving to an invalid slot name', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'nonexistent');
        }).toThrow(
          'Invalid slot "nonexistent" for component "twoColumns". Valid slots: left, right',
        );
      });

      it('should throw when specifying a slot for a component without slots', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const textId1 = doc.addNode('root', 'text', { content: 'Hello' });
        const textId2 = doc.addNode('root', 'text', { content: 'World' });

        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'inside', 'children');
        }).toThrow(
          'Component "text" has no slots, but slot "children" was specified',
        );
      });

      it('should throw when target node does not exist', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        expect(() => {
          doc.moveNodeRelativeTo(textId, 'nonexistent-id', 'inside', 'left');
        }).toThrow('Target node "nonexistent-id" not found');
      });

      it('should throw when specifying slot for a $slot target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const stackId = doc.addNode('root', 'stack', { gap: 10 });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        // The slot node ID is `${stackId}:children`
        const slotNodeId = `${stackId}:children`;

        expect(() => {
          doc.moveNodeRelativeTo(textId, slotNodeId, 'inside', 'someSlot');
        }).toThrow('Cannot specify slotName when target is a slot node');
      });

      it('should default to first slot when moving inside a component with slots but no slot specified', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        // Moving inside without slot name should default to first slot (left)
        doc.moveNodeRelativeTo(textId, twoColId, 'inside');

        // Verify node was moved to the first slot (left)
        expect(doc.getChildren(`${twoColId}:left`)).toContain(textId);
        expect(doc.getChildren(`${twoColId}:right`)).not.toContain(textId);
      });

      it('should allow moving inside a $slot node directly', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const stackId = doc.addNode('root', 'stack', { gap: 10 });
        const textId = doc.addNode('root', 'text', { content: 'Hello' });

        // Moving directly into a slot node (not the component) should work
        const slotNodeId = `${stackId}:children`;
        expect(() => {
          doc.moveNodeRelativeTo(textId, slotNodeId, 'inside');
        }).not.toThrow();

        expect(doc.getChildren(slotNodeId)).toContain(textId);
      });

      it('should not validate slot for before/after positions', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const textId1 = doc.addNode('root', 'text', { content: 'First' });
        const textId2 = doc.addNode('root', 'text', { content: 'Second' });

        // before/after should work without slot validation
        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'before');
        }).not.toThrow();

        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'after');
        }).not.toThrow();
      });
    });

    describe('basic move operations', () => {
      it('should move node before target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const textId1 = doc.addNode('root', 'text', { content: 'First' });
        const textId2 = doc.addNode('root', 'text', { content: 'Second' });
        const textId3 = doc.addNode('root', 'text', { content: 'Third' });

        doc.moveNodeRelativeTo(textId3, textId1, 'before');

        const children = doc.getChildren('root');
        expect(children).toEqual([textId3, textId1, textId2]);
      });

      it('should move node after target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const textId1 = doc.addNode('root', 'text', { content: 'First' });
        const textId2 = doc.addNode('root', 'text', { content: 'Second' });
        const textId3 = doc.addNode('root', 'text', { content: 'Third' });

        doc.moveNodeRelativeTo(textId1, textId3, 'after');

        const children = doc.getChildren('root');
        expect(children).toEqual([textId2, textId3, textId1]);
      });

      it('should move node inside target slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry });

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' });
        const textId1 = doc.addNode('root', 'text', {
          content: 'Left content',
        });
        const textId2 = doc.addNode('root', 'text', {
          content: 'Right content',
        });

        doc.moveNodeRelativeTo(textId1, twoColId, 'inside', 'left');
        doc.moveNodeRelativeTo(textId2, twoColId, 'inside', 'right');

        expect(doc.getChildren(`${twoColId}:left`)).toEqual([textId1]);
        expect(doc.getChildren(`${twoColId}:right`)).toEqual([textId2]);
      });
    });
  });
});
