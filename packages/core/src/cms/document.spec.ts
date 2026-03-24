import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { defineComponent, field } from '#schema'
import { createPageDocument, type SchemaRegistry } from './document'

// Test schemas
const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const stackSchema = defineComponent({
  type: 'stack',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children' },
  },
})

const twoColumnsSchema = defineComponent({
  type: 'twoColumns',
  props: field.object({
    gap: field.string(),
  }),
  defaultValues: () => ({ gap: 'medium' }),
  slots: {
    left: { label: 'Left' },
    right: { label: 'Right' },
  },
})

const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    padding: field.number(),
  }),
  defaultValues: () => ({ padding: 0 }),
  slots: {
    content: { label: 'Content', allowedTypes: [textSchema, stackSchema] },
  },
})

const stackWithDefaultsSchema = defineComponent({
  type: 'stackWithDefaults',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [
      { type: 'text', props: { content: 'Default child 1' } },
      { type: 'text', props: { content: 'Default child 2' } },
    ],
  },
})

const nestedDefaultsSchema = defineComponent({
  type: 'nestedDefaults',
  props: field.object({
    title: field.string(),
  }),
  defaultValues: () => ({ title: '' }),
  slots: {
    body: { label: 'Body' },
  },
  defaultSlots: {
    body: [{ type: 'stackWithDefaults', props: { gap: 8 } }],
  },
})

const overrideDefaultsSchema = defineComponent({
  type: 'overrideDefaults',
  props: field.object({
    label: field.string(),
  }),
  defaultValues: () => ({ label: '' }),
  slots: {
    main: { label: 'Main' },
  },
  defaultSlots: {
    main: [
      {
        type: 'stackWithDefaults',
        props: { gap: 16 },
        defaultSlots: {
          children: [{ type: 'text', props: { content: 'Overridden child' } }],
        },
      },
    ],
  },
})

const coloredSchema = defineComponent({
  type: 'colored',
  props: field.object({
    label: field.string(),
    color: field.string().default('red'),
    opacity: field.number().default(1),
  }),
  defaultValues: () => ({ label: '' }),
})

const testRegistry = {
  text: textSchema,
  stack: stackSchema,
  twoColumns: twoColumnsSchema,
  container: containerSchema,
  stackWithDefaults: stackWithDefaultsSchema,
  nestedDefaults: nestedDefaultsSchema,
  overrideDefaults: overrideDefaultsSchema,
  colored: coloredSchema,
} satisfies SchemaRegistry

describe('PageDocument', () => {
  let ydoc: Y.Doc

  beforeEach(() => {
    ydoc = new Y.Doc()
  })

  describe('moveNodeRelativeTo', () => {
    describe('slot validation', () => {
      it('should allow moving to a valid slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        // Create structure: root -> twoColumns -> (left slot, right slot)
        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        // Should not throw when moving to valid slot
        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'left')
        }).not.toThrow()

        // Verify the node was moved to the correct slot
        const leftSlotChildren = doc.getChildren(`${twoColId}:left`)
        expect(leftSlotChildren).toContain(textId)
      })

      it('should allow moving to another valid slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        // Move to right slot
        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'right')
        }).not.toThrow()

        const rightSlotChildren = doc.getChildren(`${twoColId}:right`)
        expect(rightSlotChildren).toContain(textId)
      })

      it('should throw when moving to an invalid slot name', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        expect(() => {
          doc.moveNodeRelativeTo(textId, twoColId, 'inside', 'nonexistent')
        }).toThrow(
          'Invalid slot "nonexistent" for component "twoColumns". Valid slots: left, right',
        )
      })

      it('should throw when specifying a slot for a component without slots', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const textId1 = doc.addNode('root', 'text', { content: 'Hello' })
        const textId2 = doc.addNode('root', 'text', { content: 'World' })

        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'inside', 'children')
        }).toThrow(
          'Component "text" has no slots, but slot "children" was specified',
        )
      })

      it('should throw when target node does not exist', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        expect(() => {
          doc.moveNodeRelativeTo(textId, 'nonexistent-id', 'inside', 'left')
        }).toThrow('Target node "nonexistent-id" not found')
      })

      it('should throw when specifying slot for a $slot target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const stackId = doc.addNode('root', 'stack', { gap: 10 })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        // The slot node ID is `${stackId}:children`
        const slotNodeId = `${stackId}:children`

        expect(() => {
          doc.moveNodeRelativeTo(textId, slotNodeId, 'inside', 'someSlot')
        }).toThrow('Cannot specify slotName when target is a slot node')
      })

      it('should default to first slot when moving inside a component with slots but no slot specified', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        // Moving inside without slot name should default to first slot (left)
        doc.moveNodeRelativeTo(textId, twoColId, 'inside')

        // Verify node was moved to the first slot (left)
        expect(doc.getChildren(`${twoColId}:left`)).toContain(textId)
        expect(doc.getChildren(`${twoColId}:right`)).not.toContain(textId)
      })

      it('should allow moving inside a $slot node directly', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const stackId = doc.addNode('root', 'stack', { gap: 10 })
        const textId = doc.addNode('root', 'text', { content: 'Hello' })

        // Moving directly into a slot node (not the component) should work
        const slotNodeId = `${stackId}:children`
        expect(() => {
          doc.moveNodeRelativeTo(textId, slotNodeId, 'inside')
        }).not.toThrow()

        expect(doc.getChildren(slotNodeId)).toContain(textId)
      })

      it('should not validate slot for before/after positions', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const textId1 = doc.addNode('root', 'text', { content: 'First' })
        const textId2 = doc.addNode('root', 'text', { content: 'Second' })

        // before/after should work without slot validation
        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'before')
        }).not.toThrow()

        expect(() => {
          doc.moveNodeRelativeTo(textId2, textId1, 'after')
        }).not.toThrow()
      })
    })

    describe('basic move operations', () => {
      it('should move node before target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const textId1 = doc.addNode('root', 'text', { content: 'First' })
        const textId2 = doc.addNode('root', 'text', { content: 'Second' })
        const textId3 = doc.addNode('root', 'text', { content: 'Third' })

        doc.moveNodeRelativeTo(textId3, textId1, 'before')

        const children = doc.getChildren('root')
        expect(children).toEqual([textId3, textId1, textId2])
      })

      it('should move node after target', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const textId1 = doc.addNode('root', 'text', { content: 'First' })
        const textId2 = doc.addNode('root', 'text', { content: 'Second' })
        const textId3 = doc.addNode('root', 'text', { content: 'Third' })

        doc.moveNodeRelativeTo(textId1, textId3, 'after')

        const children = doc.getChildren('root')
        expect(children).toEqual([textId2, textId3, textId1])
      })

      it('should move node inside target slot', () => {
        const doc = createPageDocument({ ydoc, registry: testRegistry })

        const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
        const textId1 = doc.addNode('root', 'text', {
          content: 'Left content',
        })
        const textId2 = doc.addNode('root', 'text', {
          content: 'Right content',
        })

        doc.moveNodeRelativeTo(textId1, twoColId, 'inside', 'left')
        doc.moveNodeRelativeTo(textId2, twoColId, 'inside', 'right')

        expect(doc.getChildren(`${twoColId}:left`)).toEqual([textId1])
        expect(doc.getChildren(`${twoColId}:right`)).toEqual([textId2])
      })
    })
  })

  describe('defaultSlots', () => {
    it('should create default children in slots on addNode', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const nodeId = doc.addNode('root', 'stackWithDefaults', { gap: 10 })
      const slotChildren = doc.getChildren(`${nodeId}:children`)

      expect(slotChildren).toHaveLength(2)
      expect(doc.getNode(slotChildren[0]!)?.type).toBe('text')
      expect(
        (doc.getNodeProps(slotChildren[0]!) as { content: string })?.content,
      ).toBe('Default child 1')
      expect(doc.getNode(slotChildren[1]!)?.type).toBe('text')
      expect(
        (doc.getNodeProps(slotChildren[1]!) as { content: string })?.content,
      ).toBe('Default child 2')
    })

    it('should apply nested defaultSlots recursively', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const nodeId = doc.addNode('root', 'nestedDefaults', {
        title: 'Test',
      })
      const bodyChildren = doc.getChildren(`${nodeId}:body`)

      expect(bodyChildren).toHaveLength(1)
      const stackNode = bodyChildren[0]!
      expect(doc.getNode(stackNode)?.type).toBe('stackWithDefaults')

      const stackSlotChildren = doc.getChildren(`${stackNode}:children`)
      expect(stackSlotChildren).toHaveLength(2)
      expect(
        (doc.getNodeProps(stackSlotChildren[0]!) as { content: string })
          ?.content,
      ).toBe('Default child 1')
      expect(
        (doc.getNodeProps(stackSlotChildren[1]!) as { content: string })
          ?.content,
      ).toBe('Default child 2')
    })

    it('should use parent defaultSlots override over child schema defaults', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const nodeId = doc.addNode('root', 'overrideDefaults', {
        label: 'Test',
      })
      const mainChildren = doc.getChildren(`${nodeId}:main`)

      expect(mainChildren).toHaveLength(1)
      const stackNode = mainChildren[0]!
      expect(doc.getNode(stackNode)?.type).toBe('stackWithDefaults')

      const stackSlotChildren = doc.getChildren(`${stackNode}:children`)
      expect(stackSlotChildren).toHaveLength(1)
      expect(
        (doc.getNodeProps(stackSlotChildren[0]!) as { content: string })
          ?.content,
      ).toBe('Overridden child')
    })
  })

  describe('props validation', () => {
    it('should allow addNode with no props', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      expect(() => {
        doc.addNode('root', 'stack')
      }).not.toThrow()
    })

    it('should allow addNode with partial props', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      expect(() => {
        doc.addNode('root', 'stack', { gap: 10 })
      }).not.toThrow()
    })

    it('should throw on invalid props in addNode', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      expect(() => {
        doc.addNode('root', 'text', { content: 123 as unknown as string })
      }).toThrow('Invalid props for "text"')
    })

    it('should throw on invalid props in defaultSlots', () => {
      const badDefaultsSchema = defineComponent({
        type: 'badDefaults',
        props: field.object({}),
        slots: {
          children: { label: 'Children' },
        },
        defaultSlots: {
          children: [{ type: 'text', props: { content: 999 as unknown } }],
        },
      })

      const reg = {
        ...testRegistry,
        badDefaults: badDefaultsSchema,
      } satisfies SchemaRegistry

      const doc = createPageDocument({ ydoc, registry: reg })

      expect(() => {
        doc.addNode('root', 'badDefaults')
      }).toThrow('Invalid props for "text"')
    })
  })

  describe('zod schema defaults', () => {
    it('should apply .default() values from zod schema when adding a node', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const nodeId = doc.addNode('root', 'colored', { label: 'Test' })
      const props = doc.getNodeProps(nodeId) as {
        label: string
        color: string
        opacity: number
      }

      expect(props.label).toBe('Test')
      expect(props.color).toBe('red')
      expect(props.opacity).toBe(1)
    })

    it('should allow overriding .default() values', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const nodeId = doc.addNode('root', 'colored', {
        label: 'Test',
        color: 'blue',
      })
      const props = doc.getNodeProps(nodeId) as {
        label: string
        color: string
        opacity: number
      }

      expect(props.color).toBe('blue')
      expect(props.opacity).toBe(1)
    })

    it('should apply .default() values when adding via addNodeRelativeTo', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const textId = doc.addNode('root', 'text', { content: 'anchor' })
      const nodeId = doc.addNodeRelativeTo(textId, 'after', 'colored', {
        label: 'Relative',
      })
      const props = doc.getNodeProps(nodeId) as {
        label: string
        color: string
        opacity: number
      }

      expect(props.label).toBe('Relative')
      expect(props.color).toBe('red')
      expect(props.opacity).toBe(1)
    })
  })

  describe('addNodeRelativeTo', () => {
    it('should add a node before the target', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const textId1 = doc.addNode('root', 'text', { content: 'First' })
      doc.addNode('root', 'text', { content: 'Second' })

      const newId = doc.addNodeRelativeTo(textId1, 'before', 'text', {
        content: 'Inserted',
      })

      const children = doc.getChildren('root')
      expect(children[0]).toBe(newId)
      expect(children[1]).toBe(textId1)
    })

    it('should add a node after the target', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const textId1 = doc.addNode('root', 'text', { content: 'First' })
      const textId2 = doc.addNode('root', 'text', { content: 'Second' })

      const newId = doc.addNodeRelativeTo(textId1, 'after', 'text', {
        content: 'Inserted',
      })

      const children = doc.getChildren('root')
      expect(children).toEqual([textId1, newId, textId2])
    })

    it('should add a node inside the target', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const stackId = doc.addNode('root', 'stack', { gap: 10 })
      const newId = doc.addNodeRelativeTo(stackId, 'inside', 'text', {
        content: 'Child',
      })

      const slotChildren = doc.getChildren(`${stackId}:children`)
      expect(slotChildren).toContain(newId)
    })

    it('should be a single undo step', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      doc.addNode('root', 'text', { content: 'Existing' })
      const textId1 = doc.addNode('root', 'text', { content: 'Anchor' })
      doc.undoManager.stopCapturing()

      doc.addNodeRelativeTo(textId1, 'after', 'text', {
        content: 'New',
      })

      expect(doc.getChildren('root')).toHaveLength(3)

      doc.undoManager.undo()

      expect(doc.getChildren('root')).toHaveLength(2)
    })
  })

  describe('allowedTypes', () => {
    it('should allow permitted types in addNode', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const slotId = `${containerId}:content`

      expect(() => {
        doc.addNode(slotId, 'text', { content: 'Hello' })
      }).not.toThrow()
    })

    it('should reject disallowed types in addNode', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const slotId = `${containerId}:content`

      expect(() => {
        doc.addNode(slotId, 'twoColumns', { gap: 'medium' })
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "container". Allowed types: text, stack',
      )
    })

    it('should reject disallowed types in moveNodeRelativeTo to $slot', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })
      const slotId = `${containerId}:content`

      expect(() => {
        doc.moveNodeRelativeTo(twoColId, slotId, 'inside')
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "container". Allowed types: text, stack',
      )
    })

    it('should reject disallowed types in moveNodeRelativeTo with slotName', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })

      expect(() => {
        doc.moveNodeRelativeTo(twoColId, containerId, 'inside', 'content')
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "container". Allowed types: text, stack',
      )
    })

    it('should allow permitted types in moveNodeRelativeTo', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const textId = doc.addNode('root', 'text', { content: 'Hello' })

      expect(() => {
        doc.moveNodeRelativeTo(textId, containerId, 'inside', 'content')
      }).not.toThrow()

      expect(doc.getChildren(`${containerId}:content`)).toContain(textId)
    })

    it('should validate allowedTypes for defaultSlots children', () => {
      const restrictedSchema = defineComponent({
        type: 'restricted',
        props: field.object({}),
        slots: {
          content: { label: 'Content', allowedTypes: [textSchema] },
        },
        defaultSlots: {
          // @ts-expect-error - intentionally testing runtime rejection of disallowed type
          content: [{ type: 'twoColumns', props: { gap: 'medium' } }],
        },
      })

      const reg = {
        ...testRegistry,
        restricted: restrictedSchema,
      } satisfies SchemaRegistry

      const doc = createPageDocument({ ydoc, registry: reg })

      expect(() => {
        doc.addNode('root', 'restricted')
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "restricted". Allowed types: text',
      )
    })

    it('should reject disallowed types in moveNodeRelativeTo before/after', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const slotId = `${containerId}:content`
      const textId = doc.addNode(slotId, 'text', { content: 'Existing' })
      const twoColId = doc.addNode('root', 'twoColumns', { gap: 'medium' })

      expect(() => {
        doc.moveNodeRelativeTo(twoColId, textId, 'before')
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "container". Allowed types: text, stack',
      )

      expect(() => {
        doc.moveNodeRelativeTo(twoColId, textId, 'after')
      }).toThrow(
        'Type "twoColumns" is not allowed in slot "content" of "container". Allowed types: text, stack',
      )
    })

    it('should allow permitted types in moveNodeRelativeTo before/after', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })

      const containerId = doc.addNode('root', 'container', { padding: 10 })
      const slotId = `${containerId}:content`
      const existingText = doc.addNode(slotId, 'text', { content: 'Existing' })
      const newText = doc.addNode('root', 'text', { content: 'New' })

      expect(() => {
        doc.moveNodeRelativeTo(newText, existingText, 'before')
      }).not.toThrow()

      expect(doc.getChildren(slotId)[0]).toBe(newText)
    })

    it('should allow permitted types in defaultSlots children', () => {
      const validDefaultsSchema = defineComponent({
        type: 'validDefaults',
        props: field.object({}),
        slots: {
          content: {
            label: 'Content',
            allowedTypes: [textSchema, stackSchema],
          },
        },
        defaultSlots: {
          content: [
            { type: 'text', props: { content: 'hello' } },
            { type: 'stack', props: { gap: 8 } },
          ],
        },
      })

      const reg = {
        ...testRegistry,
        validDefaults: validDefaultsSchema,
      } satisfies SchemaRegistry

      const doc = createPageDocument({ ydoc, registry: reg })

      expect(() => {
        doc.addNode('root', 'validDefaults')
      }).not.toThrow()
    })
  })
})
