import type { ReactNode } from 'react'

import { assertType, describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import type { SlotContent } from './component.js'
import type { PropsOf } from './type-utils.js'

import { defineComponent } from './component.js'
import { field } from './fields/index.js'

const noSlotsSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
})

const withSlotsSchema = defineComponent({
  type: 'stack',
  props: field.object({
    gap: field.number(),
  }),
  slots: {
    children: { label: 'Children' },
  },
})

const objectArraySchema = defineComponent({
  type: 'objectArray',
  props: field.object({
    items: field.array(
      field.object({
        title: field.string(),
        description: field.string(),
      }),
    ),
  }),
})

const stringArraySchema = defineComponent({
  type: 'stringArray',
  props: field.object({
    tags: field.array(field.string()),
  }),
})

const optionalObjectArraySchema = defineComponent({
  type: 'optionalArray',
  props: field.object({
    items: field.array(field.object({ name: field.string() }).optional()),
  }),
})

const unionArraySchema = defineComponent({
  type: 'unionArray',
  props: field.object({
    blocks: field.array(
      field.union([
        field.object({ text: field.string() }),
        field.object({ src: field.string() }),
      ]),
    ),
  }),
})

const discriminatedUnionArraySchema = defineComponent({
  type: 'discriminatedUnionArray',
  props: field.object({
    items: field.array(
      field.discriminatedUnion('kind', [
        z.object({ kind: z.literal('a'), value: z.string() }),
        z.object({ kind: z.literal('b'), count: z.number() }),
      ]),
    ),
  }),
})

const mixedUnionArraySchema = defineComponent({
  type: 'mixedUnionArray',
  props: field.object({
    items: field.array(
      field.union([field.object({ name: field.string() }), field.string()]),
    ),
  }),
})

const enumBranchDiscriminatedUnionSchema = defineComponent({
  type: 'enumBranchDiscriminatedUnion',
  props: field.object({
    source: field.discriminatedUnion('useTemplate', [
      field.object({
        useTemplate: z.literal(false),
        type: field.enum({ options: ['a', 'b'] }),
      }),
      field.object({
        useTemplate: z.literal(true),
        templateId: field.string(),
      }),
    ]),
  }),
})

describe('PropsOf', () => {
  it('is just the props of a schema without slots, refetch or an editor api', () => {
    expectTypeOf<PropsOf<typeof noSlotsSchema>>().toEqualTypeOf<{
      content: string
    }>()
  })

  it('does not include slots when none are defined', () => {
    type Props = PropsOf<typeof noSlotsSchema>
    assertType<Props>({ content: '' })

    type HasSlots = 'slots' extends keyof Props ? true : false
    assertType<HasSlots>(false as const)
  })

  it('includes slots when defined', () => {
    type Props = PropsOf<typeof withSlotsSchema>
    assertType<Props>({
      gap: 0,
      slots: { children: null as unknown as SlotContent<'children'> },
    })

    type HasSlots = 'slots' extends keyof Props ? true : false
    assertType<HasSlots>(true as const)
  })

  it('rejects reserved slot names', () => {
    expect(() =>
      defineComponent({
        type: 'reserved',
        props: field.object({ content: field.string() }),
        // @ts-expect-error -- $-prefixed slot names are reserved
        slots: { $counts: { label: 'Reserved' } },
      }),
    ).toThrowError(/reserved/u)
  })

  it('brands slot values with the slot name', () => {
    type Props = PropsOf<typeof withSlotsSchema>
    type Slot = Props['slots']['children']

    assertType<SlotContent<'children'>>(null as unknown as Slot)
    assertType<ReactNode>(null as unknown as Slot)
    assertType<SlotContent>(null as unknown as Slot)

    // @ts-expect-error -- unbranded ReactNode is not a slot value
    assertType<Slot>(null as unknown as ReactNode)
    // @ts-expect-error -- slot names are checked
    assertType<SlotContent<'other'>>(null as unknown as Slot)
  })

  it('exposes __id?: string on each item of an array of objects', () => {
    type Props = PropsOf<typeof objectArraySchema>
    type Item = NonNullable<Props['items']>[number]

    // accepts items with or without __id (it is optional and synthesised at runtime)
    assertType<Props>({
      items: [{ title: 't', description: 'd' }],
    })
    assertType<Props>({
      items: [{ __id: '1:0', title: 't', description: 'd' }],
    })

    type HasItemId = '__id' extends keyof Item ? true : false
    assertType<HasItemId>(true as const)
  })

  it('does not augment arrays of primitive items', () => {
    type Props = PropsOf<typeof stringArraySchema>
    type Item = NonNullable<Props['tags']>[number]

    assertType<Item>('plain string')
    type HasItemId = '__id' extends keyof Item ? true : false
    assertType<HasItemId>(false as const)
  })

  it('augments items inside an optional() wrapper as well', () => {
    type Props = PropsOf<typeof optionalObjectArraySchema>
    type Item = NonNullable<NonNullable<Props['items']>[number]>

    type HasItemId = '__id' extends keyof Item ? true : false
    assertType<HasItemId>(true as const)
  })

  it('exposes __id on each branch of a union of objects', () => {
    type Props = PropsOf<typeof unionArraySchema>
    type Item = NonNullable<Props['blocks']>[number]

    type EveryBranchHasId = Item extends infer I
      ? '__id' extends keyof I
        ? true
        : false
      : never
    assertType<EveryBranchHasId>(true as const)
  })

  it('exposes __id on each branch of a discriminatedUnion of objects', () => {
    type Props = PropsOf<typeof discriminatedUnionArraySchema>
    type Item = NonNullable<Props['items']>[number]

    type EveryBranchHasId = Item extends infer I
      ? '__id' extends keyof I
        ? true
        : false
      : never
    assertType<EveryBranchHasId>(true as const)
  })

  it('types a discriminatedUnion field whose branch contains an enum', () => {
    type Props = PropsOf<typeof enumBranchDiscriminatedUnionSchema>
    type Source = Props['source']
    type Flag = Source extends { useTemplate: infer F } ? F : 'NOT_TYPED'
    assertType<Flag>(true as boolean)

    // The blank branch's `type` enum survives instead of collapsing to ReactNode.
    type BlankType =
      Extract<Source, { useTemplate: false }> extends {
        type: infer U
      }
        ? U
        : 'NOT_TYPED'
    assertType<BlankType>('a' as 'a' | 'b')
  })

  it('does not augment a mixed union (object + primitive)', () => {
    type Props = PropsOf<typeof mixedUnionArraySchema>
    type Item = NonNullable<Props['items']>[number]

    // the string branch never has __id, so the distributive check yields
    // `true | false`, which is not assignable to `true`.
    type EveryBranchHasId = Item extends infer I
      ? '__id' extends keyof I
        ? true
        : false
      : never
    assertType<EveryBranchHasId>(false as const)
  })
})
