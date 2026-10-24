import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { getFieldMeta } from './field-meta.js'
import { cms } from './registry.js'

describe('getFieldMeta', () => {
  it('returns undefined for schema without metadata', () => {
    expect(getFieldMeta(z.string())).toBeUndefined()
  })

  it('returns metadata registered on a schema', () => {
    const schema = z.string().register(cms, { widget: 'text', label: 'Name' })
    expect(getFieldMeta(schema)).toEqual({ widget: 'text', label: 'Name' })
  })

  it('finds metadata through wrappers', () => {
    const inner = z.string().register(cms, { label: 'Wrapped' })
    expect(getFieldMeta(inner.optional())).toEqual({ label: 'Wrapped' })
    expect(getFieldMeta(inner.default('x'))).toEqual({ label: 'Wrapped' })
  })

  it('finds metadata registered on ZodLazy', () => {
    const lazy = z
      .lazy(() => z.string())
      .register(cms, { widget: 'richtext' as const })
    expect(getFieldMeta(lazy)).toEqual({ widget: 'richtext' })
  })
})
