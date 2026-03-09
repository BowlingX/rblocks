import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { defineComponent, defineResolverInput, field } from '#schema'
import { componentSchemaToJsonSchema } from './json-schema'

describe('componentSchemaToJsonSchema', () => {
  describe('discriminated unions', () => {
    it('converts a simple discriminated union to RJSF dependencies format', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          content: field.discriminatedUnion('kind', [
            z.object({
              kind: z.literal('text'),
              body: field.string({ label: 'Body' }),
            }),
            z.object({
              kind: z.literal('image'),
              src: field.string({ label: 'Image URL' }),
            }),
          ]),
        }),
      })

      const { jsonSchema, uiSchema } = componentSchemaToJsonSchema(schema)

      expect(jsonSchema).toMatchSnapshot()
      expect(uiSchema).toMatchSnapshot()
    })

    it('converts a three-variant union with optionLabels', () => {
      const schema = defineComponent({
        type: 'showcase',
        props: field.object({
          items: field.array(
            field.discriminatedUnion(
              'variant',
              [
                z.object({
                  variant: z.literal('text'),
                  title: field.string({ label: 'Title' }),
                  body: field.richtext({
                    label: 'Body',
                    singleBlock: { tag: 'paragraph' },
                  }),
                  style: field.enum({
                    label: 'Style',
                    options: [
                      { value: 'info', label: 'Info' },
                      { value: 'warning', label: 'Warning' },
                      { value: 'success', label: 'Success' },
                    ],
                  }),
                }),
                z.object({
                  variant: z.literal('image'),
                  src: field.string({ label: 'Image URL' }),
                  alt: field.string({ label: 'Alt Text' }),
                  caption: field.string({ label: 'Caption' }),
                }),
                z.object({
                  variant: z.literal('video'),
                  url: field.string({ label: 'Video URL' }),
                  poster: field.string({ label: 'Poster Image' }),
                  autoplay: field.boolean({ label: 'Autoplay' }),
                }),
              ],
              {
                label: 'Content Items',
                optionLabels: {
                  text: 'Text Callout',
                  image: 'Image Card',
                  video: 'Video Embed',
                },
              },
            ),
            { label: 'Items' },
          ),
        }),
      })

      const { jsonSchema, uiSchema } = componentSchemaToJsonSchema(schema)

      expect(jsonSchema).toMatchSnapshot()
      expect(uiSchema).toMatchSnapshot()
    })

    it('produces correct JSON schema structure for dependencies', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          block: field.discriminatedUnion('type', [
            z.object({
              type: z.literal('heading'),
              level: field.number({ label: 'Level' }),
            }),
            z.object({
              type: z.literal('paragraph'),
              indent: field.boolean({ label: 'Indent' }),
            }),
          ]),
        }),
      })

      const { jsonSchema } = componentSchemaToJsonSchema(schema)

      expect(jsonSchema.properties?.block).toEqual(
        expect.objectContaining({
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['heading', 'paragraph'] },
          },
          required: ['type'],
          dependencies: {
            type: {
              oneOf: [
                {
                  properties: {
                    type: { enum: ['heading'] },
                    level: { title: 'Level', type: 'number' },
                  },
                  required: ['level'],
                },
                {
                  properties: {
                    type: { enum: ['paragraph'] },
                    indent: {
                      default: false,
                      title: 'Indent',
                      type: 'boolean',
                    },
                  },
                },
              ],
            },
          },
        }),
      )
    })

    it('maps optionLabels to ui:enumNames on the discriminator field', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          item: field.discriminatedUnion(
            'kind',
            [
              z.object({
                kind: z.literal('a'),
                value: field.string({ label: 'Value' }),
              }),
              z.object({
                kind: z.literal('b'),
                count: field.number({ label: 'Count' }),
              }),
            ],
            {
              optionLabels: { a: 'Option A', b: 'Option B' },
            },
          ),
        }),
      })

      const { uiSchema } = componentSchemaToJsonSchema(schema)

      expect(uiSchema.item).toEqual(
        expect.objectContaining({
          kind: { 'ui:enumNames': ['Option A', 'Option B'] },
        }),
      )
    })

    it('propagates widget metadata from union variant fields into uiSchema', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          block: field.discriminatedUnion('type', [
            z.object({
              type: z.literal('note'),
              text: field.richtext({
                label: 'Text',
                singleBlock: { tag: 'paragraph' },
              }),
            }),
            z.object({
              type: z.literal('color'),
              value: field.color({
                label: 'Color',
                format: 'hex',
              }),
            }),
          ]),
        }),
      })

      const { uiSchema } = componentSchemaToJsonSchema(schema)

      expect(uiSchema.block?.text).toEqual({
        'ui:field': 'RichTextField',
        'ui:options': {
          singleBlock: { tag: 'paragraph' },
        },
      })
      expect(uiSchema.block?.value).toMatchSnapshot()
    })

    it('handles a union nested inside an array inside an object', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          sections: field.array(
            field.discriminatedUnion('type', [
              z.object({
                type: z.literal('text'),
                content: field.string({ label: 'Content' }),
              }),
              z.object({
                type: z.literal('divider'),
                thickness: field.number({ label: 'Thickness' }),
              }),
            ]),
          ),
        }),
      })

      const { jsonSchema } = componentSchemaToJsonSchema(schema)
      const items = jsonSchema.properties?.sections as { items: unknown }

      expect(items.items).toEqual(
        expect.objectContaining({
          type: 'object',
          dependencies: expect.objectContaining({
            type: expect.any(Object),
          }),
        }),
      )
    })
  })

  describe('unions', () => {
    it('strips additionalProperties from anyOf branches', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          block: field.union([
            field.object({
              heading: field.string({ label: 'Heading' }),
            }),
            field.object({
              paragraph: field.string({ label: 'Paragraph' }),
            }),
          ]),
        }),
      })

      const { jsonSchema } = componentSchemaToJsonSchema(schema)
      const block = jsonSchema.properties?.block as { anyOf: unknown[] }

      for (const option of block.anyOf) {
        expect(option).not.toHaveProperty('additionalProperties')
      }
    })

    it('generates per-option uiSchema with field labels', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          block: field.union(
            [
              field.object({
                heading: field.string({ label: 'Heading' }),
                level: field.number({ label: 'Level' }),
              }),
              field.object({
                paragraph: field.string({ label: 'Paragraph' }),
                indent: field.boolean({ label: 'Indent' }),
              }),
            ],
            {
              label: 'Block',
              optionLabels: ['Heading Block', 'Paragraph Block'],
            },
          ),
        }),
      })

      const { uiSchema } = componentSchemaToJsonSchema(schema)

      expect(uiSchema.block).toEqual({
        'ui:title': 'Block',
        anyOf: [
          {
            'ui:title': 'Heading Block',
            heading: { 'ui:title': 'Heading' },
            level: { 'ui:title': 'Level' },
          },
          {
            'ui:title': 'Paragraph Block',
            paragraph: { 'ui:title': 'Paragraph' },
            indent: { 'ui:title': 'Indent' },
          },
        ],
      })
    })

    it('generates option labels without field.union metadata', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          value: field.union([
            field.object({
              title: field.string({ label: 'Title' }),
            }),
            field.object({
              count: field.number({ label: 'Count' }),
            }),
          ]),
        }),
      })

      const { uiSchema } = componentSchemaToJsonSchema(schema)

      expect(uiSchema.value).toEqual({
        anyOf: [
          { title: { 'ui:title': 'Title' } },
          { count: { 'ui:title': 'Count' } },
        ],
      })
    })

    it('sets emptyValue to null for nullable fields', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          name: field.string({ label: 'Name' }).nullable(),
          count: field.number({ label: 'Count' }).nullish(),
          title: field.string({ label: 'Title' }),
          subtitle: field.string({ label: 'Subtitle' }).optional(),
        }),
      })

      const { uiSchema } = componentSchemaToJsonSchema(schema)

      expect(uiSchema.name?.['ui:options']).toEqual({
        emptyValue: { type: 'null' },
      })
      expect(uiSchema.count?.['ui:options']).toEqual({
        emptyValue: { type: 'null' },
      })
      expect(uiSchema.title).not.toHaveProperty('ui:options')
      expect(uiSchema.title).toEqual({ 'ui:title': 'Title' })
      expect(uiSchema.subtitle?.['ui:options']).toEqual({
        emptyValue: { type: 'undefined' },
      })
    })

    it('generates ExternalField uiSchema inside union options', () => {
      const testInput = defineResolverInput<{ name: string }>()({
        name: 'testResolver',
        input: field.object({ id: field.string({ label: 'ID' }) }),
      })

      const schema = defineComponent({
        type: 'test',
        props: field.object({
          blocks: field.array(
            field.union(
              [
                field.object({
                  text: field.string({ label: 'Text' }),
                }),
                field.object({
                  ext: field.external(testInput),
                }),
              ],
              { label: 'Block', optionLabels: ['Text', 'External'] },
            ),
          ),
        }),
      })

      const { jsonSchema, uiSchema } = componentSchemaToJsonSchema(schema)
      const itemsUi = uiSchema.blocks?.items
      const itemsJsonSchema = (
        jsonSchema.properties?.blocks as Record<string, unknown> | undefined
      )?.items as Record<string, unknown> | undefined

      const jsonSchemaKey = itemsJsonSchema?.anyOf ? 'anyOf' : 'oneOf'
      expect(itemsUi).toHaveProperty(jsonSchemaKey)

      const anyOfUi = itemsUi?.[jsonSchemaKey]

      expect(anyOfUi).toBeDefined()
      expect(anyOfUi).toHaveLength(2)

      const externalOptionUi = anyOfUi?.[1]
      expect(externalOptionUi.ext).toEqual(
        expect.objectContaining({
          'ui:field': 'ExternalField',
        }),
      )
    })
  })
})
