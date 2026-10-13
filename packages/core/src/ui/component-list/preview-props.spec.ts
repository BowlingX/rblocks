import { isValidElement } from 'react'

import { describe, expect, it } from 'vitest'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import {
  type ComponentSchemaInput,
  type PropsOf,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import { buildComponentListEntries } from './preview-props.js'

function Stub() {
  return null
}

function getEntryData<T extends ComponentSchemaInput>(schema: T) {
  const registry = {
    [schema.type]: { schema, component: Stub },
  } as unknown as ComponentRegistry<SchemaRegistry>

  const entries = buildComponentListEntries(registry)
  const entry = entries.find((e) => e.type === schema.type)
  if (!entry) throw new Error(`No entry for "${schema.type}"`)
  return entry.data as PropsOf<T>
}

describe('buildComponentListEntries', () => {
  describe('external fields', () => {
    it('should provide loading state stub for external fields', () => {
      const input = defineResolverInput<{ value: number }>()({
        name: 'testResolver',
        input: field.object({ id: field.string({ label: 'ID' }).default('') }),
      })
      const schema = defineComponent({
        type: 'withExternal',
        props: field.object({
          label: field.string().default(''),
          data: field.external(input),
        }),
      })
      const data = getEntryData(schema)

      expect(data.label).toBe('')
      expect(data.data).toMatchObject({
        status: 'loading',
        data: undefined,
        error: undefined,
      })
      expect(data.data.input).toBeDefined()
    })
  })

  describe('array __id', () => {
    it('synthesises a stable __id on each array-of-object preview item', () => {
      const schema = defineComponent({
        type: 'withArray',
        props: field.object({
          items: field.array(field.object({ label: field.string() })),
        }),
        defaultValues: () => ({
          items: [{ label: 'a' }, { label: 'b' }, { label: 'c' }],
        }),
      })

      const data = getEntryData(schema) as {
        items: { __id?: string; label: string }[]
      }

      expect(data.items).toHaveLength(3)
      const ids = data.items.map((item) => item.__id)
      expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(
        true,
      )
      expect(new Set(ids).size).toBe(3)
      // synthesised id encodes the path so re-renders are stable
      expect(ids).toEqual(['items.0', 'items.1', 'items.2'])
    })

    it('does not add __id to arrays of primitives', () => {
      const schema = defineComponent({
        type: 'primitiveArray',
        props: field.object({
          tags: field.array(field.string()),
        }),
        defaultValues: () => ({ tags: ['x', 'y'] }),
      })

      const data = getEntryData(schema) as { tags: unknown[] }
      expect(data.tags).toEqual(['x', 'y'])
    })

    it('does not add __id to non-array nested objects', () => {
      const schema = defineComponent({
        type: 'nestedObject',
        props: field.object({
          details: field.object({ author: field.string() }),
        }),
        defaultValues: () => ({ details: { author: 'alice' } }),
      })

      const data = getEntryData(schema) as {
        details: Record<string, unknown>
      }
      expect(data.details).not.toHaveProperty('__id')
    })
  })

  describe('slots', () => {
    const childSchema = defineComponent({
      type: 'previewChild',
      props: field.object({ label: field.string().default('') }),
    })

    const containerSchema = defineComponent({
      type: 'previewContainer',
      props: field.object({ title: field.string().default('') }),
      slots: { children: { label: 'Children' } },
      defaultSlots: {
        children: [
          { type: 'previewChild' },
          { type: 'missingFromRegistry' },
          { type: 'previewChild' },
        ],
      },
    })

    const emptySlotSchema = defineComponent({
      type: 'previewEmpty',
      props: field.object({ title: field.string().default('') }),
      slots: { children: { label: 'Children' } },
    })

    function getSlotValue(type: string) {
      const registry = {
        previewChild: { schema: childSchema, component: Stub },
        previewContainer: { schema: containerSchema, component: Stub },
        previewEmpty: { schema: emptySlotSchema, component: Stub },
      } as unknown as ComponentRegistry<SchemaRegistry>

      const entries = buildComponentListEntries(registry)
      const entry = entries.find((e) => e.type === type)
      if (!entry) throw new Error(`No entry for "${type}"`)
      return (entry.data as { slots: Record<string, unknown> }).slots[
        'children'
      ]
    }

    it('carries the null-filtered default child count on the slot element', () => {
      const slotValue = getSlotValue('previewContainer')
      expect(isValidElement(slotValue)).toBe(true)
      const props = (slotValue as { props: Record<string, unknown> }).props
      expect(props['data-slot']).toBe('children')
      expect(props['data-slot-count']).toBe(2)
    })

    it('keeps empty slots null', () => {
      expect(getSlotValue('previewEmpty')).toBeNull()
    })

    it('lists only the given types, seeding their default children with the slots the parent gives them, like an insert does', () => {
      const columnsSchema = defineComponent({
        type: 'previewColumns',
        props: field.object({ title: field.string().default('') }),
        slots: { cells: { label: 'Cells' } },
        defaultSlots: { cells: [{ type: 'previewChild' }] },
      })
      const sectionSchema = defineComponent({
        type: 'previewSection',
        props: field.object({ title: field.string().default('') }),
        slots: { rows: { label: 'Rows' } },
        defaultSlots: {
          rows: [
            {
              type: 'previewColumns',
              defaultSlots: {
                cells: [{ type: 'previewChild' }, { type: 'previewChild' }],
              },
            },
          ],
        },
      })
      const registry = {
        previewChild: { schema: childSchema, component: Stub },
        previewColumns: { schema: columnsSchema, component: Stub },
        previewSection: { schema: sectionSchema, component: Stub },
      } as unknown as ComponentRegistry<SchemaRegistry>
      const entries = buildComponentListEntries(
        registry,
        new Set(['previewSection']),
      )
      expect(entries.map((entry) => entry.type)).toEqual(['previewSection'])
      const [section] = entries
      type Slotted = { props: { slots: Record<string, SlotElement> } }
      type SlotElement = {
        props: { children: Slotted; 'data-slot-count': number }
      }
      const rows = (section!.data as Slotted['props']).slots['rows']!
      expect(rows.props.children.props.slots['cells']!.props).toMatchObject({
        'data-slot-count': 2,
      })
    })
  })

  describe('richtext fields', () => {
    it('should convert richtext defaultValues to ReactNode', () => {
      const schema = defineComponent({
        type: 'withRichtext',
        props: field.object({
          title: field.richtext({ label: 'Title' }),
        }),
        defaultValues: () => ({
          title: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Hello world' }],
              },
            ],
          },
        }),
      })
      const data = getEntryData(schema)

      expect(data.title).toBeDefined()
      expect(isValidElement(data.title)).toBe(true)
    })

    it('should render empty richtext when no defaultValues provided', () => {
      const schema = defineComponent({
        type: 'noRichtextDefault',
        props: field.object({
          title: field.richtext({ label: 'Title' }),
          name: field.string().default('test'),
        }),
      })
      const data = getEntryData(schema)

      expect(isValidElement(data.title)).toBe(true)
      expect(data.name).toBe('test')
    })
  })
})
