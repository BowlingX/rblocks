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
