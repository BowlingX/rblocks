import { registerCmsMeta } from '@rblocks/core/schema/meta'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { z } from 'zod'

import type { ReferenceFieldConstraint } from '../registry/reference-fields.js'
import type { RichTextConstraint } from '../registry/richtext-constraints.js'

import { collectRichTextConstraints } from '../registry/richtext-constraints.js'
import {
  ReferenceFieldSchema,
  RichTextConstraintSchema,
} from './constraint-schemas.js'

describe('wire schemas', () => {
  it('name every key of the constraint they carry', () => {
    // `satisfies z.ZodType<T>` in the source misses an optional key the schema forgot; this does not.
    expectTypeOf<
      keyof z.output<typeof RichTextConstraintSchema>
    >().toEqualTypeOf<keyof RichTextConstraint>()
    expectTypeOf<keyof z.output<typeof ReferenceFieldSchema>>().toEqualTypeOf<
      keyof ReferenceFieldConstraint
    >()
  })
})

describe('RichTextConstraintSchema', () => {
  it('carries linkKinds and imageEdit through structured output', () => {
    // Undeclared keys are stripped, so a constraint the registry reports is lost unless the schema names it.
    const props = z.object({
      body: registerCmsMeta(z.object({}).loose(), {
        widget: 'richtext',
        assets: { imageEdit: false },
      } as never) as unknown as z.ZodType,
    })
    const constraint = collectRichTextConstraints(props)[0]

    const parsed = RichTextConstraintSchema.parse(constraint)
    expect(parsed.imageEdit).toBe(false)
    expect(parsed.linkKinds).toEqual(['document', 'external', 'asset'])
  })
})
