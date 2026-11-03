// fallow-ignore-file code-duplication
// test intentionally mirrors the showcase schema shape

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { defineComponent, defineResolverInput, field } from '#schema'

import { describeFormSchema } from './describe-form-schema.js'
import { componentSchemaToFormSchemaProps } from './index.js'

describe('componentSchemaToFormSchemaProps', () => {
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

      const { jsonSchema, uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(jsonSchema).toMatchSnapshot('jsonSchema')
      expect(uiSchema).toMatchSnapshot('uiSchema')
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

      const { jsonSchema, uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(jsonSchema).toMatchSnapshot('jsonSchema')
      expect(uiSchema).toMatchSnapshot('uiSchema')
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

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['item']).toEqual(
        expect.objectContaining({
          kind: { 'ui:enumNames': ['Option A', 'Option B'] },
        }),
      )
    })

    it('maps discriminatorWidget to ui:widget on the discriminator field', () => {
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
            { discriminatorWidget: 'radio' },
          ),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['item']).toEqual(
        expect.objectContaining({ kind: { 'ui:widget': 'RadioWidget' } }),
      )
    })

    it('ignores discriminatorWidget for a boolean discriminator', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          item: field.discriminatedUnion(
            'enabled',
            [
              z.object({
                enabled: z.literal(true),
                value: field.string({ label: 'Value' }),
              }),
              z.object({ enabled: z.literal(false) }),
            ],
            { discriminatorWidget: 'radio' },
          ),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['item']?.['enabled']).toBeUndefined()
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

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['block']?.text).toEqual({
        'ui:field': 'RichTextField',
        'ui:options': {
          emptyValue: { type: 'value', value: { type: 'doc' } },
          singleBlock: { tag: 'paragraph' },
        },
      })
      expect(uiSchema['block']?.value).toMatchSnapshot()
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

      const { jsonSchema } = componentSchemaToFormSchemaProps(schema)
      const items = jsonSchema.properties?.['sections'] as { items: unknown }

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

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['block']).toEqual({
        anyOf: [
          {
            'ui:title': 'Heading Block',
          },
          {
            indent: {
              'ui:options': {
                emptyValue: { type: 'value', value: false },
              },
            },
            'ui:title': 'Paragraph Block',
          },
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

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['name']?.['ui:options']).toEqual({
        emptyValue: { type: 'null' },
      })
      expect(uiSchema['count']?.['ui:options']).toEqual({
        emptyValue: { type: 'null' },
      })
      expect(uiSchema['subtitle']?.['ui:options']).toEqual({
        emptyValue: { type: 'undefined' },
      })
    })

    it('sets emptyValue to literal default for fields with default()', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          title: field.string({ label: 'Title' }).default('Hello'),
          count: field.number({ label: 'Count' }).default(42),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['title']?.['ui:options']).toEqual({
        emptyValue: { type: 'value', value: 'Hello' },
      })
      expect(uiSchema['count']?.['ui:options']).toEqual({
        emptyValue: { type: 'value', value: 42 },
      })
    })

    it('emits ui:readonly when meta.readonly is true', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          identifier: field.string({ label: 'ID', readonly: true }),
          plain: field.string({ label: 'Plain' }),
          scheduledAt: field.datetime({
            label: 'Scheduled at',
            readonly: true,
          }),
          tags: field.array(field.string({ label: 'Tag' }), {
            label: 'Tags',
            readonly: true,
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['identifier']?.['ui:readonly']).toBe(true)
      expect(uiSchema['plain']?.['ui:readonly']).toBeUndefined()
      expect(uiSchema['scheduledAt']?.['ui:readonly']).toBe(true)
      expect(uiSchema['scheduledAt']?.['ui:widget']).toBe('DatetimeWidget')
      expect(uiSchema['tags']?.['ui:readonly']).toBe(true)
    })

    it('emits labelPosition into ui:options when set', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          hero: field.string({ label: 'Hero', labelPosition: 'top' }),
          plain: field.string({ label: 'Plain' }),
          group: field.object({
            nested: field.string({ label: 'Nested', labelPosition: 'top' }),
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['hero']?.['ui:options']).toEqual(
        expect.objectContaining({ labelPosition: 'top' }),
      )
      expect(
        uiSchema['plain']?.['ui:options']?.['labelPosition'],
      ).toBeUndefined()
      expect(uiSchema['group']?.['nested']?.['ui:options']).toEqual(
        expect.objectContaining({ labelPosition: 'top' }),
      )
    })

    it('emits descriptionVariant into ui:options for object fields', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          notice: field.object(
            { name: field.string({ label: 'Name' }) },
            { description: 'Read this first', descriptionVariant: 'info' },
          ),
          plain: field.object({ name: field.string({ label: 'Name' }) }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['notice']?.['ui:options']).toEqual(
        expect.objectContaining({ descriptionVariant: 'info' }),
      )
      expect(
        uiSchema['plain']?.['ui:options']?.['descriptionVariant'],
      ).toBeUndefined()
    })

    it('emits unit into ui:options for number fields', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          width: field.number({ label: 'Width', unit: 'px' }),
          plain: field.number({ label: 'Plain' }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['width']?.['ui:options']).toEqual(
        expect.objectContaining({ unit: 'px' }),
      )
      expect(uiSchema['plain']?.['ui:options']?.['unit']).toBeUndefined()
    })

    it('respects copyable:false on ArrayFieldMeta', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          locked: field.array(field.string({ label: 'Item' }), {
            label: 'Locked',
            copyable: false,
          }),
          defaulted: field.array(field.string({ label: 'Item' }), {
            label: 'Defaulted',
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['locked']?.['ui:options']).toEqual(
        expect.objectContaining({ copyable: false }),
      )
      expect(uiSchema['defaulted']?.['ui:options']).toEqual(
        expect.objectContaining({ copyable: true }),
      )
    })

    it('respects orderable:false on ArrayFieldMeta', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          fixed: field.array(field.string({ label: 'Item' }), {
            label: 'Fixed',
            orderable: false,
          }),
          defaulted: field.array(field.string({ label: 'Item' }), {
            label: 'Defaulted',
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['fixed']?.['ui:options']).toEqual(
        expect.objectContaining({ orderable: false }),
      )
      expect(uiSchema['defaulted']?.['ui:options']).toEqual(
        expect.objectContaining({ orderable: true }),
      )
    })

    it('writes previewField only when set on ArrayFieldMeta', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          labelled: field.array(
            field.object({
              icon: field.string({ label: 'Icon' }),
              title: field.string({ label: 'Title' }),
            }),
            { label: 'Labelled', previewField: 'title' },
          ),
          defaulted: field.array(
            field.object({ title: field.string({ label: 'Title' }) }),
            { label: 'Defaulted' },
          ),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['labelled']?.['ui:options']).toEqual(
        expect.objectContaining({ previewField: 'title' }),
      )
      expect(uiSchema['defaulted']?.['ui:options']).not.toHaveProperty(
        'previewField',
      )
    })

    it('sets copyable on arrays even when wrapped with default()', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          links: field
            .array(
              field.object({
                label: field.string({ label: 'Label' }),
                url: field.string({ label: 'URL' }),
              }),
              { label: 'Links' },
            )
            .default([{ label: 'Example', url: 'https://example.com' }]),
          tags: field.array(field.string({ label: 'Tag' }), { label: 'Tags' }),
          optionalList: field.array(field.string({ label: 'Item' })).optional(),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['links']?.['ui:options']).toEqual(
        expect.objectContaining({ copyable: true }),
      )
      expect(uiSchema['tags']?.['ui:options']).toEqual(
        expect.objectContaining({ copyable: true }),
      )
      expect(uiSchema['optionalList']?.['ui:options']).toEqual(
        expect.objectContaining({ copyable: true }),
      )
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

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)
      const itemsUi = uiSchema['blocks']?.items

      expect(itemsUi).toHaveProperty('anyOf')

      const anyOfUi = itemsUi?.anyOf

      expect(anyOfUi).toBeDefined()
      expect(anyOfUi).toHaveLength(2)

      const externalOptionUi = anyOfUi?.[1]
      expect(externalOptionUi.ext).toEqual(
        expect.objectContaining({
          'ui:field': 'ExternalField',
        }),
      )
    })

    it('builds the uiSchema of record values', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          notes: field.record(field.string({ widget: 'textarea' })),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['notes']?.additionalProperties).toEqual(
        expect.objectContaining({ 'ui:widget': 'TextareaWidget' }),
      )
    })

    it('gives every union option its own uiSchema so none inherits the union one', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          value: field.union([z.string(), z.number()], {
            label: 'Value',
            labelPosition: 'top',
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['value']?.anyOf).toEqual([{}, {}])
    })

    const externalOf = (input: z.ZodType) =>
      field.external(
        defineResolverInput<unknown>()({ name: 'testResolver', input }),
      )

    it.each([
      [
        'a discriminated union input',
        externalOf(
          field.discriminatedUnion('type', [
            field.object({ type: z.literal('page') }),
            field.object({ type: z.literal('post'), tag: field.string() }),
          ]),
        ),
      ],
      [
        'an optional external field',
        externalOf(field.object({ id: field.string() })).optional(),
      ],
    ])('generates ExternalField uiSchema for %s', (_, ext) => {
      const { uiSchema } = componentSchemaToFormSchemaProps(
        defineComponent({ type: 'test', props: field.object({ ext }) }),
      )

      expect(uiSchema['ext']?.['ui:field']).toBe('ExternalField')
    })
  })
  describe('password fields', () => {
    it('maps field.password to the password widget with autocomplete', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          currentPassword: field.password({
            label: 'Current password',
            autocomplete: 'current-password',
          }),
          name: field.string({ label: 'Name', autocomplete: 'username' }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['currentPassword']).toEqual(
        expect.objectContaining({
          'ui:widget': 'password',
          'ui:autocomplete': 'current-password',
        }),
      )
      expect(uiSchema['name']).toEqual(
        expect.objectContaining({ 'ui:autocomplete': 'username' }),
      )
      expect(uiSchema['name']?.['ui:widget']).toBeUndefined()
    })
  })

  describe('hidden widget and copy option', () => {
    it('maps the hidden widget to the rjsf alias and forwards copy and mono as options', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          rowId: field.string({ widget: 'hidden' }).optional(),
          token: field.string({
            label: 'Token',
            copy: true,
            mono: true,
            readonly: true,
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['rowId']).toEqual(
        expect.objectContaining({ 'ui:widget': 'hidden' }),
      )
      expect(uiSchema['token']).toEqual(
        expect.objectContaining({
          'ui:readonly': true,
          'ui:options': expect.objectContaining({ copy: true, mono: true }),
        }),
      )
    })
  })

  describe('textarea widget', () => {
    it('maps widget meta to the textarea widget and forwards the mono option', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          notes: field.string({ label: 'Notes', widget: 'textarea' }),
          keys: field.string({ label: 'Keys', widget: 'textarea', mono: true }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['notes']).toEqual(
        expect.objectContaining({ 'ui:widget': 'TextareaWidget' }),
      )
      expect(uiSchema['notes']?.['ui:options']?.['mono']).toBeUndefined()
      expect(uiSchema['keys']).toEqual(
        expect.objectContaining({
          'ui:options': expect.objectContaining({ mono: true }),
        }),
      )
    })
  })
})

describe('describeFormSchema', () => {
  it('shares its schemas with the converted form schema', () => {
    const schema = defineComponent({
      type: 'test',
      props: field.object({ title: field.string({ label: 'Title' }) }),
    })

    const description = describeFormSchema(schema.props)
    const converted = componentSchemaToFormSchemaProps(schema)

    expect(describeFormSchema(schema.props)).toBe(description)
    expect(converted.jsonSchema).toBe(description.jsonSchema)
    expect(converted.uiSchema).toBe(description.uiSchema)
  })
})
