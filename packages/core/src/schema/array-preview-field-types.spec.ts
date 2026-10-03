import type * as z from 'zod'

import { describe, expectTypeOf, it } from 'vitest'

import { field } from './fields/index.js'

const item = field.object({
  icon: field.string(),
  title: field.string(),
})

type PreviewFieldFor<T extends z.ZodType> = NonNullable<
  Parameters<typeof field.array<T>>[1]
>['previewField']

describe('previewField', () => {
  it('offers the text keys of an object item', () => {
    expectTypeOf<PreviewFieldFor<typeof item>>().toEqualTypeOf<
      'icon' | 'title' | undefined
    >()
  })

  it('offers optional text keys and skips non-text ones', () => {
    const mixed = field.object({
      title: field.string().optional(),
      count: field.number(),
      nested: field.object({ deep: field.string() }),
      body: field.richtext(),
    })

    expectTypeOf<PreviewFieldFor<typeof mixed>>().toEqualTypeOf<
      'title' | undefined
    >()
  })

  it('still offers keys when the item itself is optional', () => {
    expectTypeOf<
      PreviewFieldFor<ReturnType<typeof item.optional>>
    >().toEqualTypeOf<'icon' | 'title' | undefined>()
  })

  it('is unavailable for non-object items', () => {
    expectTypeOf<
      PreviewFieldFor<ReturnType<typeof field.string>>
    >().toEqualTypeOf<undefined>()
  })
})
