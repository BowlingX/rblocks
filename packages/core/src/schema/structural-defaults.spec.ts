import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { resolveStructuralDefault } from './structural-defaults.js'

describe('resolveStructuralDefault', () => {
  it('starts a record without entries', () => {
    expect(resolveStructuralDefault(z.record(z.string(), z.string()))).toEqual(
      {},
    )
  })
})
