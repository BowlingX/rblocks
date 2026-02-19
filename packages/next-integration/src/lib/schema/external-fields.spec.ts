import { describe, expect, it } from 'vitest'
import { collectExternalFields, defineComponent, field } from './cms'

describe('collectExternalFields', () => {
  it('returns empty array for schema with no external fields', () => {
    const schema = defineComponent({
      type: 'text',
      props: field.object({
        title: field.string({ label: 'Title' }),
        count: field.number(),
      }),
    })

    expect(schema.externalFields).toEqual([])
  })

  it('finds a top-level external field', () => {
    const schema = defineComponent({
      type: 'hero',
      props: field.object({
        title: field.string(),
        image: field.external('images', {
          id: field.string({ label: 'Image ID' }),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['image'])
    expect(schema.externalFields[0].resolver).toBe('images')
  })

  it('finds nested external fields inside objects', () => {
    const schema = defineComponent({
      type: 'card',
      props: field.object({
        title: field.string(),
        cta: field.object({
          label: field.string(),
          link: field.external('links', {
            href: field.string(),
          }),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['cta', 'link'])
    expect(schema.externalFields[0].resolver).toBe('links')
  })

  it('finds multiple external fields at different depths', () => {
    const schema = defineComponent({
      type: 'page',
      props: field.object({
        hero: field.external('images', {
          id: field.string(),
        }),
        footer: field.object({
          copyright: field.string(),
          social: field.external('social-links', {
            platform: field.string(),
          }),
        }),
      }),
    })

    expect(schema.externalFields).toHaveLength(2)
    expect(schema.externalFields[0].path).toEqual(['hero'])
    expect(schema.externalFields[0].resolver).toBe('images')
    expect(schema.externalFields[1].path).toEqual(['footer', 'social'])
    expect(schema.externalFields[1].resolver).toBe('social-links')
  })

  it('finds external fields inside arrays using wildcard path', () => {
    const schema = defineComponent({
      type: 'gallery',
      props: field.object({
        items: field.array(
          field.object({
            caption: field.string(),
            media: field.external('media', {
              assetId: field.string(),
            }),
          }),
        ),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['items', '*', 'media'])
    expect(schema.externalFields[0].resolver).toBe('media')
  })

  it('handles optional external fields (wrapped in ZodOptional)', () => {
    const schema = defineComponent({
      type: 'banner',
      props: field.object({
        background: field
          .external('images', {
            id: field.string(),
          })
          .optional(),
      }),
    })

    expect(schema.externalFields).toHaveLength(1)
    expect(schema.externalFields[0].path).toEqual(['background'])
    expect(schema.externalFields[0].resolver).toBe('images')
  })

  it('returns cached externalFields on the component schema', () => {
    const schema = defineComponent({
      type: 'test',
      props: field.object({
        data: field.external('api', {
          endpoint: field.string(),
        }),
      }),
    })

    expect(schema.externalFields).toBe(schema.externalFields)
  })

  it('preserves input schema on the descriptor', () => {
    const schema = defineComponent({
      type: 'product',
      props: field.object({
        details: field.external('products', {
          sku: field.string(),
          region: field.string(),
        }),
      }),
    })

    const descriptor = schema.externalFields[0]
    const shape = (
      descriptor.inputSchema as unknown as { shape: Record<string, unknown> }
    ).shape
    expect(shape).toHaveProperty('sku')
    expect(shape).toHaveProperty('region')
  })

  it('works with collectExternalFields directly on a sub-schema', () => {
    const subSchema = field.object({
      nested: field.external('resolver', {
        key: field.string(),
      }),
    })

    const results = collectExternalFields(subSchema)
    expect(results).toHaveLength(1)
    expect(results[0].path).toEqual(['nested'])
  })
})
