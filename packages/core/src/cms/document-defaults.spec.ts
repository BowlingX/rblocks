import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { defineComponent, defineResolverInput, field } from '#schema'

import { type SchemaRegistry, createPageDocument } from './document.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string().default(''),
  }),
})

const coloredSchema = defineComponent({
  type: 'colored',
  props: field.object({
    label: field.string().default(''),
    color: field.string().default('red'),
    opacity: field.number().default(1),
  }),
})

const withArraySchema = defineComponent({
  type: 'withArray',
  props: field.object({
    title: field.string().default(''),
    items: field.array(field.string()),
  }),
})

const withNestedObjectSchema = defineComponent({
  type: 'withNested',
  props: field.object({
    config: field.object({
      tags: field.array(field.string()),
      enabled: field.boolean().default(true),
    }),
  }),
})

const withOptionalArraySchema = defineComponent({
  type: 'withOptArray',
  props: field.object({
    items: field.array(field.string()).optional(),
  }),
})

const withUnionSchema = defineComponent({
  type: 'withUnion',
  props: field.object({
    heading: field.string().default(''),
    content: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('text'),
        text: field.string().default(''),
      }),
      z.object({
        kind: z.literal('image'),
        src: field.string().default(''),
      }),
    ]),
  }),
})

const slotParentSchema = defineComponent({
  type: 'slotParent',
  props: field.object({
    title: field.string().default(''),
  }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [{ type: 'withArray', props: { title: 'From slot' } }],
  },
})

interface TestData {
  value: number
}

const testResolverInput = defineResolverInput<TestData>()({
  name: 'testResolver',
  input: field.object({ id: field.string({ label: 'ID' }).default('') }),
})

const withExternalSchema = defineComponent({
  type: 'withExternal',
  props: field.object({
    title: field.string().default(''),
    data: field.external(testResolverInput),
  }),
})

const testRegistry = {
  text: textSchema,
  colored: coloredSchema,
  withArray: withArraySchema,
  withNested: withNestedObjectSchema,
  withOptArray: withOptionalArraySchema,
  withUnion: withUnionSchema,
  slotParent: slotParentSchema,
  withExternal: withExternalSchema,
} satisfies SchemaRegistry

describe('PageDocument defaults', () => {
  let ydoc: Y.Doc

  beforeEach(() => {
    ydoc = new Y.Doc()
  })

  describe('zod .default() values', () => {
    it('should apply .default() when no props provided', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'colored')
      const props = doc.getNodeProps(nodeId) as {
        label: string
        color: string
        opacity: number
      }

      expect(props.label).toBe('')
      expect(props.color).toBe('red')
      expect(props.opacity).toBe(1)
    })

    it('should allow overriding .default() values', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'colored', { color: 'blue' })
      const props = doc.getNodeProps(nodeId) as {
        label: string
        color: string
        opacity: number
      }

      expect(props.color).toBe('blue')
      expect(props.opacity).toBe(1)
    })
  })

  describe('structural defaults', () => {
    it('should initialize required arrays to []', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'withArray')
      const props = doc.getNodeProps(nodeId) as {
        title: string
        items: string[]
      }

      expect(props.title).toBe('')
      expect([...props.items]).toEqual([])
    })

    it('should not initialize optional arrays', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'withOptArray')
      const props = doc.getNodeProps(nodeId) as {
        items: string[] | undefined
      }

      expect(props.items).toBeUndefined()
    })

    it('should initialize required nested objects with their structural defaults', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'withNested')
      const props = doc.getNodeProps(nodeId) as {
        config: { tags: string[]; enabled: boolean }
      }

      expect([...props.config.tags]).toEqual([])
      expect(props.config.enabled).toBe(true)
    })

    it('should initialize required discriminated unions to first variant', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'withUnion')
      const props = doc.getNodeProps(nodeId) as {
        heading: string
        content: { kind: string; text?: string }
      }

      expect(props.content.kind).toBe('text')
      expect(props.content.text).toBe('')
    })

    it('should initialize required external fields with empty input defaults', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const nodeId = doc.addNode('root', 'withExternal')
      const props = doc.getNodeProps(nodeId) as {
        title: string
        data: { id: string }
      }

      expect(props.title).toBe('')
      expect(props.data.id).toBe('')
    })
  })

  describe('defaultSlots with structural defaults', () => {
    it('should apply structural defaults to children created via defaultSlots', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const parentId = doc.addNode('root', 'slotParent')
      const children = doc.getChildren(`${parentId}:children`)

      expect(children).toHaveLength(1)

      const childProps = doc.getNodeProps(children[0]!) as {
        title: string
        items: string[]
      }
      expect(childProps.title).toBe('From slot')
      expect([...childProps.items]).toEqual([])
    })
  })

  describe('addNodeRelativeTo', () => {
    it('should apply all defaults when creating via addNodeRelativeTo', () => {
      const doc = createPageDocument({ ydoc, registry: testRegistry })
      const anchor = doc.addNode('root', 'text')
      const nodeId = doc.addNodeRelativeTo(anchor, 'after', 'withArray', {
        title: 'Inserted',
      })
      const props = doc.getNodeProps(nodeId) as {
        title: string
        items: string[]
      }

      expect(props.title).toBe('Inserted')
      expect([...props.items]).toEqual([])
    })
  })
})
