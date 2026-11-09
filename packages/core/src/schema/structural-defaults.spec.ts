import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { resolveStructuralDefault } from './structural-defaults.js'

describe('resolveStructuralDefault', () => {
  it('merges the defaults of both sides of an intersection', () => {
    const schema = z
      .object({ tags: z.array(z.string()) })
      .and(z.object({ links: z.record(z.string(), z.string()) }))

    expect(resolveStructuralDefault(schema)).toEqual({ tags: [], links: {} })
    expect(
      resolveStructuralDefault(z.string().and(z.string().min(1))),
    ).toBeUndefined()
  })

  it('starts a record without entries', () => {
    expect(resolveStructuralDefault(z.record(z.string(), z.string()))).toEqual(
      {},
    )
  })
})
