import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { z } from 'zod'
import { componentSchemaToJsonSchema, defineComponent, field } from '#schema'
import { JsonForm } from './json-form'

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

const nullishEnumForm = componentSchemaToJsonSchema(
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
    formData: { color: 'red', size: null },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Size')).toBeInTheDocument()
    })

    const sizeSelect = canvas.getAllByRole('combobox')[1]
    await userEvent.click(sizeSelect)

    const smallOption = await body.findByRole('option', { name: 'Small' })
    await userEvent.click(smallOption)

    await waitFor(() => {
      expect(sizeSelect).toHaveTextContent('Small')
    })
  },
}

const nullishStringForm = componentSchemaToJsonSchema(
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
    formData: { title: 'Hello', subtitle: 'World', caption: null },
    onChange: fn(),
  },
}

const nullishNumberForm = componentSchemaToJsonSchema(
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
    formData: { width: 100, height: null, opacity: 0.5 },
    onChange: fn(),
  },
}

const mixedNullishForm = componentSchemaToJsonSchema(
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

const unionForm = componentSchemaToJsonSchema(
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
    formData: { value: 'hello', label: null, setting: 'auto' },
    onChange: fn(),
  },
}

const objectUnionForm = componentSchemaToJsonSchema(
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
          optionLabels: ['Heading', 'Paragraph', 'Image'],
        },
      ),
    }),
  }),
)

/**
 * Union of objects — produces anyOf with multiple object branches (without a discriminator).
 * Known issue: switching between options causes "additional properties" validation errors
 * because RJSF doesn't fully clean up formData from the previous branch.
 */
export const ObjectUnion: Story = {
  args: {
    schema: objectUnionForm.jsonSchema,
    uiSchema: objectUnionForm.uiSchema,
    formData: { block: { heading: 'Hello', level: 1 } },
    onChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Block')).toBeInTheDocument()
    })

    const blockSelect = canvas.getAllByRole('combobox')[0]

    await userEvent.click(blockSelect)
    const paragraphOption = await body.findByRole('option', {
      name: 'Paragraph',
    })
    await userEvent.click(paragraphOption)

    await waitFor(() => {
      const lastCall = (args.onChange as ReturnType<typeof fn>).mock.lastCall
      expect(lastCall).toBeDefined()
      const errors = lastCall?.[0]?.errors ?? []
      const hasAdditionalProps = errors.some(
        (e: { message: string }) =>
          e.message?.includes('additional properties'),
      )
      expect(hasAdditionalProps).toBe(true)
    })
  },
}
