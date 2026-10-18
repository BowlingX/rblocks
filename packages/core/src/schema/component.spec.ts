import { assertType, describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { DefaultSlotChild } from './component.js'

import { defineComponent } from './component.js'
import { defineDocument } from './document.js'
import { field } from './fields/index.js'
import { defineResolverInput } from './resolvers.js'
import { symbolRef } from './symbol-ref.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const imageSchema = defineComponent({
  type: 'image',
  props: field.object({
    src: field.string(),
    alt: field.string(),
  }),
  defaultValues: () => ({ src: '', alt: '' }),
})

const stackSchema = defineComponent({
  type: 'stack',
  props: field.object({
    gap: field.number(),
  }),
  defaultValues: () => ({ gap: 0 }),
  slots: {
    children: { label: 'Children', allowedTypes: [textSchema] },
  },
})

describe('DefaultSlotChild', () => {
  it('infers type literal from schema', () => {
    type TextChild = DefaultSlotChild<typeof textSchema>
    assertType<TextChild>({ type: 'text' })
    assertType<TextChild>({ type: 'text', props: { content: 'hello' } })
  })

  it('rejects wrong type literal', () => {
    type TextChild = DefaultSlotChild<typeof textSchema>
    // @ts-expect-error - 'image' is not assignable to 'text'
    assertType<TextChild>({ type: 'image' })
  })

  it('validates props against schema', () => {
    type TextChild = DefaultSlotChild<typeof textSchema>
    assertType<TextChild>({ type: 'text', props: { content: 'valid' } })
    // @ts-expect-error - number is not assignable to string
    assertType<TextChild>({ type: 'text', props: { content: 123 } })
  })

  it('rejects unknown props', () => {
    type TextChild = DefaultSlotChild<typeof textSchema>
    // @ts-expect-error - 'unknown' does not exist on text props
    assertType<TextChild>({ type: 'text', props: { unknown: true } })
  })

  it('distributes over union of schemas', () => {
    type Child = DefaultSlotChild<typeof textSchema | typeof imageSchema>
    assertType<Child>({ type: 'text', props: { content: 'hello' } })
    assertType<Child>({ type: 'image', props: { src: '/img.png', alt: 'A' } })
    // @ts-expect-error - 'stack' is not in the union
    assertType<Child>({ type: 'stack' })
  })

  it('does not allow mixing type and props from different schemas', () => {
    type Child = DefaultSlotChild<typeof textSchema | typeof imageSchema>
    // @ts-expect-error - src/alt belong to image, not text
    assertType<Child>({ type: 'text', props: { src: '/img.png' } })
  })

  it('includes defaultSlots keyed by slot names', () => {
    type StackChild = DefaultSlotChild<typeof stackSchema>
    assertType<StackChild>({
      type: 'stack',
      props: { gap: 8 },
      defaultSlots: {
        children: [{ type: 'text', props: { content: 'nested' } }],
      },
    })
  })

  it('rejects invalid slot keys in defaultSlots', () => {
    type StackChild = DefaultSlotChild<typeof stackSchema>
    assertType<StackChild>({
      type: 'stack',
      // @ts-expect-error - 'nonexistent' is not a slot of stack
      defaultSlots: { nonexistent: [] },
    })
  })
})

describe('defineComponent allowedTypes', () => {
  it('accepts defaultSlots matching allowedTypes', () => {
    const result = defineComponent({
      type: 'container',
      props: field.object({}),
      slots: {
        content: {
          label: 'Content',
          allowedTypes: [textSchema, imageSchema],
        },
      },
      defaultSlots: {
        content: [
          { type: 'text', props: { content: 'hello' } },
          { type: 'image', props: { src: '/a.png', alt: 'A' } },
        ],
      },
    })
    assertType<{ type: 'container' }>(result)
  })

  it('rejects defaultSlots with types not in allowedTypes', () => {
    const result = defineComponent({
      type: 'restricted',
      props: field.object({}),
      slots: {
        content: { label: 'Content', allowedTypes: [textSchema] },
      },
      defaultSlots: {
        // @ts-expect-error - image is not in allowedTypes
        content: [{ type: 'image', props: { src: '/a.png', alt: 'A' } }],
      },
    })
    assertType<{ type: 'restricted' }>(result)
  })

  it('keeps defaultSlots constrained when allowedTypes includes symbolRef', () => {
    const result = defineComponent({
      type: 'withSymbols',
      props: field.object({}),
      slots: {
        content: { label: 'Content', allowedTypes: [textSchema, symbolRef] },
      },
      defaultSlots: {
        content: [
          { type: 'text', props: { content: 'hello' } },
          // @ts-expect-error - image is not in allowedTypes
          { type: 'image', props: { src: '/a.png', alt: 'A' } },
        ],
      },
    })
    assertType<{ type: 'withSymbols' }>(result)
  })

  it('accepts allowedTypes with symbolRef on a document schema', () => {
    const result = defineDocument({
      type: 'page',
      meta: field.object({}),
      allowedTypes: [textSchema, symbolRef],
    })
    assertType<{ type: 'page' }>(result)
  })

  it('rejects wrong props for allowed type in defaultSlots', () => {
    const result = defineComponent({
      type: 'container',
      props: field.object({}),
      slots: {
        content: {
          label: 'Content',
          allowedTypes: [textSchema, imageSchema],
        },
      },
      defaultSlots: {
        // @ts-expect-error - number is not assignable to string for content
        content: [{ type: 'text', props: { content: 123 } }],
      },
    })
    assertType<{ type: 'container' }>(result)
  })

  it('allows any type when no allowedTypes specified', () => {
    const result = defineComponent({
      type: 'open',
      props: field.object({}),
      slots: {
        children: { label: 'Children' },
      },
      defaultSlots: {
        children: [
          { type: 'text', props: { content: 'hi' } },
          { type: 'anything', props: { foo: 'bar' } },
        ],
      },
    })
    assertType<{ type: 'open' }>(result)
  })

  it('rejects invalid slot keys in defaultSlots', () => {
    const result = defineComponent({
      type: 'container',
      props: field.object({}),
      slots: {
        content: { label: 'Content' },
      },
      defaultSlots: {
        // @ts-expect-error - 'nonexistent' is not a valid slot key
        nonexistent: [{ type: 'text' }],
      },
    })
    assertType<{ type: 'container' }>(result)
  })

  it('validates nested defaultSlots', () => {
    const result = defineComponent({
      type: 'page',
      props: field.object({}),
      slots: {
        body: { label: 'Body', allowedTypes: [stackSchema] },
      },
      defaultSlots: {
        body: [
          {
            type: 'stack',
            props: { gap: 16 },
            defaultSlots: {
              children: [{ type: 'text', props: { content: 'nested' } }],
            },
          },
        ],
      },
    })
    assertType<{ type: 'page' }>(result)
  })

  it('rejects invalid types in nested defaultSlots', () => {
    const result = defineComponent({
      type: 'page',
      props: field.object({}),
      slots: {
        body: { label: 'Body', allowedTypes: [stackSchema] },
      },
      defaultSlots: {
        body: [
          {
            type: 'stack',
            defaultSlots: {
              // @ts-expect-error - image is not in stackSchema's children allowedTypes
              children: [{ type: 'image', props: { src: '/a.png', alt: 'A' } }],
            },
          },
        ],
      },
    })
    assertType<{ type: 'page' }>(result)
  })
})

it.each(['a.b', '*', '__proto__'])('refuses the field name "%s"', (name) => {
  expect(() =>
    defineComponent({
      type: 'box',
      props: field.object({ nested: z.object({ [name]: field.string() }) }),
    }),
  ).toThrow(`Field "nested.${name}" has a reserved name`)
})

it('refuses an external field whose name another plain union option also uses', () => {
  const images = defineResolverInput<null>()({
    name: 'images',
    input: field.object({ id: field.string() }),
  })
  expect(() =>
    defineComponent({
      type: 'box',
      props: field.object({
        media: field.union([
          field.object({ src: field.external(images) }),
          field.object({ src: field.string() }),
        ]),
      }),
    }),
  ).toThrow('External field "media.src" sits in a union option whose "src"')
})

it('refuses fields that need a fixed path in record values', () => {
  const images = defineResolverInput<null>()({
    name: 'images',
    input: field.object({ id: field.string() }),
  })
  expect(() =>
    defineComponent({
      type: 'box',
      props: field.object({ media: field.record(field.external(images)) }),
    }),
  ).toThrow('Field "media" is a record')
  expect(() =>
    defineComponent({
      type: 'box',
      props: field.object({ notes: field.record(field.richtext()) }),
    }),
  ).toThrow('Field "notes" is a record')
})

it.each(['', 'a:b'])('refuses the slot name "%s"', (slotName) => {
  expect(() =>
    defineComponent({
      type: 'box',
      props: field.object({}),
      slots: { [slotName]: {} },
    }),
  ).toThrow(/is reserved/u)
})
