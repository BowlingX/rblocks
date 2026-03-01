import type { ReactNode } from 'react'
import { assertType, describe, it } from 'vitest'
import { defineComponent } from './component'
import { field } from './fields'
import type { PropsOf } from './type-utils'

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

const withOptionalSlotSchema = defineComponent({
  type: 'card',
  props: field.object({
    title: field.string(),
  }),
  slots: {
    header: { label: 'Header', optional: true },
    body: { label: 'Body' },
  },
})

describe('PropsOf', () => {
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
      slots: { children: null as unknown as ReactNode },
    })

    type HasSlots = 'slots' extends keyof Props ? true : false
    assertType<HasSlots>(true as const)
  })

  it('infers required and optional slots correctly', () => {
    type Props = PropsOf<typeof withOptionalSlotSchema>

    assertType<Props>({
      title: 'Card',
      slots: {
        header: undefined,
        body: null as unknown as ReactNode,
      },
    })

    assertType<Props['slots']>({
      header: undefined,
      body: null as unknown as ReactNode,
    })
  })
})
