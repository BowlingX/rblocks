import type { ReactNode } from 'react'

import { assertType, describe, it } from 'vitest'

import type { PropsOf } from './type-utils.js'

import { defineComponent } from './component.js'
import { field } from './fields.js'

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
})
