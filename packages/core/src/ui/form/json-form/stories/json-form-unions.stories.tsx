import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'
import { ExternalDataProvider } from '#ui/form/json-form'

import { JsonForm } from '../json-form.js'

/**
 * Stories for oneOf schemas, typically produced by `.nullish()` on fields.
 * These create `oneOf: [{type: 'null'}, {type: '...'}]` in JSON Schema.
 */
const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Unions',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const nullishEnumForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'nullishEnum',
    props: field.object({
      color: field
        .enum({
          label: 'Color',
          options: [
            { value: 'red', label: 'Red' },
            { value: 'blue', label: 'Blue' },
            { value: 'green', label: 'Green' },
          ],
        })
        .nullish(),
      size: field
        .enum({
          label: 'Size',
          options: [
            { value: 'sm', label: 'Small' },
            { value: 'md', label: 'Medium' },
            { value: 'lg', label: 'Large' },
          ],
        })
        .nullish(),
    }),
  }),
)

/**
 * Nullish enum fields — `.nullish()` on an enum produces a nullable field.
 * Selecting a value when the current value is null should work on the first click.
 */
export const NullishEnum: Story = {
  args: {
    schema: nullishEnumForm.jsonSchema,
    uiSchema: nullishEnumForm.uiSchema,
    validator: nullishEnumForm.validator,
    formData: { color: 'red', size: null },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Size')).toBeInTheDocument()
    })

    const sizeSelect = canvas.getAllByRole('combobox')[1]!
    await userEvent.click(sizeSelect)

    const smallOption = await body.findByRole('option', { name: 'Small' })
    await userEvent.click(smallOption)

    await waitFor(() => {
      expect(sizeSelect).toHaveTextContent('Small')
    })
  },
}

const nullishStringForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'nullishString',
    props: field.object({
      title: field.string({ label: 'Title' }),
      subtitle: field.string({ label: 'Subtitle' }).nullable(),
      caption: field.string({ label: 'Caption' }).nullish(),
    }),
  }),
)

/**
 * Nullish string fields
 */
export const NullishString: Story = {
  args: {
    schema: nullishStringForm.jsonSchema,
    uiSchema: nullishStringForm.uiSchema,
    validator: nullishStringForm.validator,
    formData: { title: 'Hello', subtitle: 'World', caption: null },
    onChange: fn(),
  },
}

const nullishNumberForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'nullishNumber',
    props: field.object({
      width: field.number({ label: 'Width' }).min(0).nullish(),
      height: field.number({ label: 'Height' }).min(0).nullish(),
      opacity: field
        .number({ label: 'Opacity' })
        .min(0)
        .max(1)
        .multipleOf(0.1)
        .nullish(),
    }),
  }),
)

/**
 * Nullish number fields
 */
export const NullishNumber: Story = {
  args: {
    schema: nullishNumberForm.jsonSchema,
    uiSchema: nullishNumberForm.uiSchema,
    validator: nullishNumberForm.validator,
    formData: { width: 100, height: null, opacity: 0.5 },
    onChange: fn(),
  },
}

const mixedNullishForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'mixedNullish',
    props: field.object({
      name: field.string({ label: 'Name' }),
      role: field
        .enum({
          label: 'Role',
          options: [
            { value: 'admin', label: 'Admin' },
            { value: 'editor', label: 'Editor' },
            { value: 'viewer', label: 'Viewer' },
          ],
        })
        .nullish(),
      age: field.number({ label: 'Age' }).min(0).nullish(),
      bio: field.string({ label: 'Bio' }).nullish(),
      active: field.boolean({ label: 'Active' }).nullish(),
      settings: field
        .object(
          {
            theme: field
              .enum({
                label: 'Theme',
                options: [
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ],
              })
              .nullish(),
            fontSize: field.number({ label: 'Font Size' }).nullish(),
          },
          { label: 'Settings' },
        )
        .nullish(),
    }),
  }),
)

/**
 * Mixed form combining required fields with various nullish field types
 */
export const MixedNullish: Story = {
  args: {
    schema: mixedNullishForm.jsonSchema,
    uiSchema: mixedNullishForm.uiSchema,
    validator: mixedNullishForm.validator,
    formData: {
      name: 'Jane',
      role: 'editor',
      age: 30,
      bio: null,
      active: true,
      settings: {
        theme: 'dark',
        fontSize: null,
      },
    },
    onChange: fn(),
  },
}

const unionForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'union',
    props: field.object({
      value: field.union([z.string(), z.number()], {
        label: 'Value',
        optionLabels: ['Text', 'Number'],
      }),
      label: field.union([z.string(), z.null()], {
        label: 'Label',
        optionLabels: ['Text', 'Null'],
      }),
      setting: field.union(
        [z.literal('auto'), z.literal('manual'), z.number().min(0).max(100)],
        {
          label: 'Setting',
          optionLabels: ['Auto', 'Manual', 'Custom Value'],
        },
      ),
    }),
  }),
)

/**
 * Explicit `z.union()` fields — produces oneOf with multiple type branches
 */
export const ZodUnion: Story = {
  args: {
    schema: unionForm.jsonSchema,
    uiSchema: unionForm.uiSchema,
    validator: unionForm.validator,
    formData: { value: 'hello', label: null, setting: 'auto' },
    onChange: fn(),
  },
}

const objectUnionForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'objectUnion',
    props: field.object({
      block: field.union(
        [
          field.object({
            heading: field.string({ label: 'Heading' }),
            level: field.number({ label: 'Level' }).min(1).max(6),
          }),
          field.object({
            paragraph: field.string({ label: 'Paragraph' }),
            indent: field.boolean({ label: 'Indent' }),
          }),
          field.object({
            src: field.string({ label: 'Image URL' }),
            alt: field.string({ label: 'Alt Text' }).optional(),
            width: field.number({ label: 'Width' }).optional(),
          }),
        ],
        {
          label: 'Block',
          placeholder: 'Pick',
          description: 'My description',
          optionLabels: ['Heading', 'Paragraph', 'Image'],
        },
      ),
    }),
  }),
)

/**
 * Union of objects — produces anyOf with multiple object branches (without a discriminator).
 * Switching between options should not produce "additional properties" validation errors.
 */
export const ObjectUnion: Story = {
  args: {
    schema: objectUnionForm.jsonSchema,
    uiSchema: objectUnionForm.uiSchema,
    validator: objectUnionForm.validator,
    formData: { block: { heading: 'Hello', level: 1 } },
    onChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Block')).toBeInTheDocument()
    })

    const blockSelect = canvas.getAllByRole('combobox')[0]!

    await userEvent.click(blockSelect)
    const paragraphOption = await body.findByRole('option', {
      name: 'Paragraph',
    })
    await userEvent.click(paragraphOption)

    await waitFor(() => {
      const lastCall = (args.onChange as ReturnType<typeof fn>).mock.lastCall
      expect(lastCall).toBeDefined()
      const errors = lastCall?.[0]?.errors ?? []
      const hasAdditionalProps = errors.some((e: { message: string }) =>
        e.message?.includes('additional properties'),
      )
      expect(hasAdditionalProps).toBe(false)
    })
  },
}

const testProductInput = defineResolverInput<{
  name: string
  price: number
}>()({
  name: 'products',
  input: field.object({ productId: field.string({ label: 'Product ID' }) }),
})

const testImageInput = defineResolverInput<{
  alt: string
  width: number
  height: number
}>()({
  name: 'imageMeta',
  input: field.object({ url: field.string({ label: 'Image URL' }) }),
})

const unionArrayExternalForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'unionArrayExternal',
    props: field.object({
      heading: field.string({ label: 'Heading' }),
      blocks: field.array(
        field.union(
          [
            field.object({
              text: field.string({ label: 'Text' }),
            }),
            field.object({
              image: field.external(testImageInput),
              caption: field.string({ label: 'Caption' }).nullish(),
            }),
            field.object({
              product: field.external(testProductInput),
            }),
          ],
          {
            label: 'Block Type',
            optionLabels: ['Text', 'Image', 'Product'],
          },
        ),
        { label: 'Content Blocks' },
      ),
    }),
  }),
)

export const UnionArrayWithExternalFields: Story = {
  args: {
    schema: unionArrayExternalForm.jsonSchema,
    uiSchema: unionArrayExternalForm.uiSchema,
    validator: unionArrayExternalForm.validator,
    formData: {
      heading: 'Mixed Content',
      blocks: [
        { text: 'Hello world' },
        { image: { url: 'https://example.com/photo.jpg' }, caption: 'A photo' },
        { product: { productId: 'prod-001' } },
      ],
    },
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <ExternalDataProvider
        externalData={{
          'blocks.1.image': {
            status: 'resolved',
            data: { alt: 'Photo', width: 800, height: 600 },
            error: undefined,
            input: { url: 'https://example.com/photo.jpg' },
            inputKey: '{"url":"https://example.com/photo.jpg"}',
          },
          'blocks.2.product': {
            status: 'resolved',
            data: { name: 'Wireless Headphones', price: 89.99 },
            error: undefined,
            input: { productId: 'prod-001' },
            inputKey: '{"productId":"prod-001"}',
          },
        }}
        onRefreshField={fn()}
        staleFields={[]}
        hasExternalFields={true}
        onRefreshNode={fn()}
      >
        <Story />
      </ExternalDataProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Content Blocks')).toBeInTheDocument()
    })

    const imagePreview = canvasElement.querySelector(
      '#root_blocks_1',
    ) as HTMLElement
    await userEvent.click(imagePreview)

    await waitFor(() => {
      const refreshButtons = body.getAllByRole('button', {
        name: /refresh external data/i,
      })
      expect(refreshButtons.length).toBeGreaterThanOrEqual(2)
    })
  },
}

const optionalObjectUnionForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'optionalObjectUnion',
    props: field.object({
      block: field
        .union(
          [
            field.object({
              heading: field.string({ label: 'Heading' }),
            }),
            field.object({
              paragraph: field.string({ label: 'Paragraph' }),
            }),
          ],
          {
            label: 'Block',
            placeholder: 'Pick a block type',
            optionLabels: ['Heading', 'Paragraph'],
          },
        )
        .optional(),
    }),
  }),
)

async function waitForBlockHeading(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await waitFor(() => {
    expect(canvas.getByText('Block')).toBeInTheDocument()
  })
  return canvas
}

/**
 * Optional union — the selector should be clearable and show the placeholder when cleared.
 */
export const OptionalUnionClearable: Story = {
  args: {
    schema: optionalObjectUnionForm.jsonSchema,
    uiSchema: optionalObjectUnionForm.uiSchema,
    validator: optionalObjectUnionForm.validator,
    formData: { block: { heading: 'Hello' } },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = await waitForBlockHeading(canvasElement)

    const clearButton = canvas.getByRole('button', { name: 'Clear' })
    expect(clearButton).toBeInTheDocument()

    await userEvent.click(clearButton)

    await waitFor(() => {
      expect(canvas.getByText('Pick a block type')).toBeInTheDocument()
    })
  },
}

/**
 * Required union — the selector should NOT be clearable.
 */
export const RequiredUnionNotClearable: Story = {
  args: {
    schema: objectUnionForm.jsonSchema,
    uiSchema: objectUnionForm.uiSchema,
    validator: objectUnionForm.validator,
    formData: { block: { heading: 'Hello', level: 1 } },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = await waitForBlockHeading(canvasElement)

    const clearButtons = canvas.queryAllByRole('button', { name: 'Clear' })
    expect(clearButtons).toHaveLength(0)
  },
}

/**
 * Union with validation errors — errors should render on the selector.
 * Uses `extraErrors` to inject an error on the union field.
 */
export const UnionWithErrors: Story = {
  args: {
    schema: objectUnionForm.jsonSchema,
    uiSchema: objectUnionForm.uiSchema,
    validator: objectUnionForm.validator,
    formData: { block: { heading: 'Hello', level: 1 } },
    extraErrors: {
      block: { __errors: ['Must select a valid block type'] },
    } as Record<string, { __errors: string[] }>,
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Block')).toBeInTheDocument()
    })

    await waitFor(() => {
      const errorIcon = canvas.getByRole('button', {
        name: 'Error message',
      })
      expect(errorIcon).toBeInTheDocument()
    })
  },
}
