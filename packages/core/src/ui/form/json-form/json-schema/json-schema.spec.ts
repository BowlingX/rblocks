// fallow-ignore-file code-duplication
// test intentionally mirrors the showcase schema shape

import { describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import { defineComponent, defineResolverInput, field } from '#schema'
import { withFormDefaults } from '#ui/form/json-form/form-defaults.js'

import { describeFormSchema } from './describe-form-schema.js'
import { componentSchemaToFormSchemaProps } from './index.js'

describe('componentSchemaToFormSchemaProps', () => {
  describe('discriminated unions', () => {
    it('seeds a defaulted union through its discriminator, so the picked branch fills its own defaults', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          app: field
            .discriminatedUnion('type', [
              z.object({
                type: z.literal('web'),
                secret: field.boolean({ label: 'Secret' }).default(true),
              }),
              z.object({
                type: z.literal('native'),
                handoff: field.boolean({ label: 'Handoff' }).default(false),
              }),
            ])
            .default({ type: 'web', secret: true }),
        }),
      })

      const props = componentSchemaToFormSchemaProps(schema)

      expect(withFormDefaults(props, {})).toEqual({
        app: { type: 'web', secret: true },
      })
      expect(withFormDefaults(props, { app: { type: 'native' } })).toEqual({
        app: { type: 'native', handoff: false },
      })
    })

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

  describe('slider widget', () => {
    it('writes the bounds and step into the schema and emits SliderWidget', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          opacity: field.number({
            label: 'Opacity',
            widget: 'slider',
            min: 0,
            max: 100,
            step: 5,
            unit: '%',
          }),
          columns: field
            .number({ label: 'Columns', widget: 'slider', min: 1, max: 6 })
            .int(),
        }),
      })

      const { jsonSchema, uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(jsonSchema.properties?.['opacity']).toEqual(
        expect.objectContaining({ minimum: 0, maximum: 100, multipleOf: 5 }),
      )
      expect(jsonSchema.properties?.['columns']).toEqual(
        expect.objectContaining({ type: 'integer', minimum: 1, maximum: 6 }),
      )
      expect(uiSchema['opacity']).toEqual(
        expect.objectContaining({
          'ui:widget': 'SliderWidget',
          'ui:options': expect.objectContaining({ unit: '%' }),
        }),
      )
      expect(uiSchema['columns']?.['ui:widget']).toBe('SliderWidget')
    })

    it('keeps the bounds of any number that ends in .int()', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          rating: field.number({ label: 'Rating' }).min(1).max(5).int(),
          above: field.number().gt(0).int(),
        }),
      })

      const { jsonSchema } = componentSchemaToFormSchemaProps(schema)

      expect(jsonSchema.properties?.['rating']).toEqual(
        expect.objectContaining({ type: 'integer', minimum: 1, maximum: 5 }),
      )
      expect(jsonSchema.properties?.['above']).toEqual(
        expect.objectContaining({ exclusiveMinimum: 0 }),
      )
    })

    it('rejects a slider without both bounds', () => {
      expectTypeOf<{ widget: 'slider'; min: number }>().not.toExtend<
        Parameters<typeof field.number>[0]
      >()
    })
  })

  describe('date bounds', () => {
    it('rejects dates outside minDate and maxDate', () => {
      const starts = field.date({
        minDate: '2026-01-01',
        maxDate: '2026-12-31',
      })
      const at = field.datetime({ minDate: '2026-01-01T00:00:00Z' })

      expect(starts.safeParse('2026-06-01').success).toBe(true)
      expect(starts.safeParse('2026-12-31').success).toBe(true)
      expect(starts.safeParse('2025-12-31').error?.issues).toEqual([
        expect.objectContaining({ code: 'too_small', origin: 'date' }),
      ])
      expect(starts.safeParse('2027-01-01').error?.issues[0]?.message).toBe(
        'Too big: expected date to be <=2026-12-31',
      )
      expect(at.safeParse('2026-01-01T01:00:00+02:00').success).toBe(false)
      expect(z.toJSONSchema(starts)).toEqual(
        expect.objectContaining({ format: 'date' }),
      )
    })

    it('passes minDate and maxDate into ui:options', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          starts: field.date({
            label: 'Starts',
            minDate: '2026-01-01',
            maxDate: '2026-12-31',
          }),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['starts']).toEqual(
        expect.objectContaining({
          'ui:widget': 'DateWidget',
          'ui:options': expect.objectContaining({
            minDate: '2026-01-01',
            maxDate: '2026-12-31',
          }),
        }),
      )
    })
  })

  describe('intersections', () => {
    it('emits the field options of both sides of an intersection', () => {
      const base = field.object(
        { title: field.string({ label: 'Title', widget: 'textarea' }) },
        { label: 'Base' },
      )
      const sizing = field.object(
        { width: field.number({ label: 'Width', unit: 'px' }) },
        { label: 'Sizing' },
      )
      const schema = defineComponent({
        type: 'test',
        props: field.object({ box: base.and(sizing) }),
      })

      const { jsonSchema, uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(jsonSchema.properties?.['box']).toHaveProperty('allOf')
      expect(uiSchema['box']?.['title']?.['ui:widget']).toBe('TextareaWidget')
      expect(uiSchema['box']?.['width']?.['ui:options']).toEqual(
        expect.objectContaining({ unit: 'px' }),
      )
    })

    it('emits the field options of an intersection zod folds into one object', () => {
      const schema = defineComponent({
        type: 'test',
        props: field.object({
          box: z
            .object({ title: field.string({ label: 'Title', mono: true }) })
            .and(z.object({ width: field.number({ unit: 'px' }) })),
        }),
      })

      const { uiSchema } = componentSchemaToFormSchemaProps(schema)

      expect(uiSchema['box']?.['title']?.['ui:options']).toEqual(
        expect.objectContaining({ mono: true }),
      )
      expect(uiSchema['box']?.['width']?.['ui:options']).toEqual(
        expect.objectContaining({ unit: 'px' }),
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
