import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { getFieldMeta } from './field-meta.js'
import { field } from './fields/index.js'
import { cms } from './registry.js'
import { getFieldMetaAtPath, getSchemaAtPath } from './schema-at-path.js'
import { resolveStructuralDefault } from './structural-defaults.js'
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

describe('getSchemaAtPath', () => {
  it('navigates into object shapes', () => {
    const title = z.string()
    const schema = z.object({ title, count: z.number() })

    expect(getSchemaAtPath(schema, 'title')).toBe(title)
    expect(getSchemaAtPath(schema, ['count'])).toBeInstanceOf(z.ZodNumber)
  })

  it('navigates plain unions, by the option the value parses as', () => {
    const text = z.string()
    const count = z.number()
    const schema = z.object({
      content: z.union([
        z.object({ size: text, sku: z.string() }),
        z.object({ size: count, url: z.string() }),
      ]),
    })

    expect(getSchemaAtPath(schema, 'content.url')).toBeInstanceOf(z.ZodString)
    expect(
      getSchemaAtPath(schema, 'content.size', {
        content: { size: 2, url: 'u' },
      }),
    ).toBe(count)
  })

  it('navigates a discriminated union nested as an option', () => {
    const media = z.string()
    const schema = z.object({
      content: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('a'), label: z.string() }),
        z.discriminatedUnion('variant', [
          z.object({ kind: z.literal('b'), variant: z.literal('x'), media }),
          z.object({ kind: z.literal('b'), variant: z.literal('y') }),
        ]),
      ]),
    })

    const value = { content: { kind: 'b', variant: 'x', media: 'm' } }
    expect(getSchemaAtPath(schema, 'content.media', value)).toBe(media)
  })

  it('returns null for missing keys', () => {
    const schema = z.object({ a: z.string() })
    expect(getSchemaAtPath(schema, 'missing')).toBeNull()
  })

  it('navigates nested objects', () => {
    const inner = z.string()
    const schema = z.object({ nested: z.object({ value: inner }) })

    expect(getSchemaAtPath(schema, 'nested.value')).toBe(inner)
    expect(getSchemaAtPath(schema, ['nested', 'value'])).toBe(inner)
  })

  it('navigates through wrapped schemas', () => {
    const inner = z.string()
    const schema = z.object({ value: inner }).optional()

    expect(getSchemaAtPath(schema, 'value')).toBe(inner)
  })

  it('navigates into arrays with numeric index', () => {
    const element = z.object({ name: z.string() })
    const schema = z.object({ items: z.array(element) })

    expect(getSchemaAtPath(schema, ['items', '0'])).toBe(element)
  })

  it('navigates into record values under any key', () => {
    const value = z.string()
    const schema = z.object({ headers: z.record(z.string(), value) })

    expect(getSchemaAtPath(schema, 'headers.accept')).toBe(value)
  })

  it('returns null for non-numeric array path', () => {
    const schema = z.object({ items: z.array(z.string()) })
    expect(getSchemaAtPath(schema, ['items', 'foo'])).toBeNull()
  })

  it('navigates into discriminated union variants', () => {
    const body = z.string()
    const src = z.string()
    const schema = z.object({
      block: z.discriminatedUnion('type', [
        z.object({ type: z.literal('text'), body }),
        z.object({ type: z.literal('image'), src }),
      ]),
    })

    expect(getSchemaAtPath(schema, ['block', 'body'])).toBe(body)
    expect(getSchemaAtPath(schema, ['block', 'src'])).toBe(src)
    expect(getSchemaAtPath(schema, ['block', 'type'])).toBeInstanceOf(
      z.ZodLiteral,
    )
  })

  it('returns null for missing key in discriminated union', () => {
    const schema = z.object({
      block: z.discriminatedUnion('type', [
        z.object({ type: z.literal('a'), x: z.string() }),
      ]),
    })

    expect(getSchemaAtPath(schema, ['block', 'nope'])).toBeNull()
  })

  it('navigates array > discriminated union > field', () => {
    const description = z.string()
    const schema = z.object({
      items: z.array(
        z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('note'), description }),
          z.object({ kind: z.literal('divider') }),
        ]),
      ),
    })

    expect(getSchemaAtPath(schema, ['items', '0', 'description'])).toBe(
      description,
    )
  })
})

describe('getFieldMetaAtPath', () => {
  it('returns metadata at a nested path', () => {
    const schema = z.object({
      section: z.object({
        title: z.string().register(cms, { label: 'Title' }),
      }),
    })

    expect(getFieldMetaAtPath(schema, 'section.title')).toEqual({
      label: 'Title',
    })
  })

  it('returns metadata through a discriminated union', () => {
    const schema = z.object({
      block: z.discriminatedUnion('type', [
        z.object({
          type: z.literal('text'),
          body: z
            .lazy(() => z.object({ type: z.string() }))
            .register(cms, { widget: 'richtext' as const }),
        }),
      ]),
    })

    expect(getFieldMetaAtPath(schema, ['block', 'body'])).toEqual({
      widget: 'richtext',
    })
  })

  it('returns undefined for non-existent path', () => {
    const schema = z.object({ a: z.string() })
    expect(getFieldMetaAtPath(schema, 'a.b.c')).toBeUndefined()
  })
})

describe('resolveStructuralDefault', () => {
  it('starts a record without entries', () => {
    expect(resolveStructuralDefault(z.record(z.string(), z.string()))).toEqual(
      {},
    )
  })
})

describe('field.richtext', () => {
  it('stores only a document root', () => {
    const schema = field.richtext()
    expect(schema.safeParse({ type: 'doc', content: [] }).success).toBe(true)
    expect(schema.safeParse({ type: 'paragraph' }).success).toBe(false)
  })
})
