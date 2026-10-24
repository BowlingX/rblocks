import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { unwrapZodSchema } from './unwrap.js'

describe('unwrapZodSchema', () => {
  it('returns a plain schema as-is', () => {
    const schema = z.string()
    expect(unwrapZodSchema(schema)).toBe(schema)
  })

  it('unwraps ZodOptional', () => {
    const inner = z.string()
    expect(unwrapZodSchema(inner.optional())).toBe(inner)
  })

  it('unwraps ZodDefault', () => {
    const inner = z.string()
    expect(unwrapZodSchema(inner.default('x'))).toBe(inner)
  })

  it('unwraps ZodNullable', () => {
    const inner = z.string()
    expect(unwrapZodSchema(inner.nullable())).toBe(inner)
  })

  it('unwraps nested wrappers', () => {
    const inner = z.string()
    expect(unwrapZodSchema(inner.optional().default('x').nullable())).toBe(
      inner,
    )
  })

  it('unwraps ZodLazy', () => {
    const inner = z.string()
    const lazy = z.lazy(() => inner)
    expect(unwrapZodSchema(lazy)).toBe(inner)
  })
})
