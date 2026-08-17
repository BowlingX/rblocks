import { registerCmsMeta } from '@rblocks/core/schema/meta'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { collectRichTextConstraints } from '../registry/richtext-constraints.js'
import { RichTextConstraintSchema } from './constraint-schemas.js'

describe('RichTextConstraintSchema', () => {
  it('carries linkKinds and imageEdit through structured output', () => {
    // Undeclared keys are stripped, so a constraint the registry reports is
    // silently lost unless the advertised schema names it.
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
