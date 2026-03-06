import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { defineComponent, field } from './index'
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
                  required: ['indent'],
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
})
