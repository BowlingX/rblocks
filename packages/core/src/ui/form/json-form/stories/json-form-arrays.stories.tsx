import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Arrays',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const arrayForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'array',
    props: field.object({
      tasks: field.array(
        field.object({
          title: field.string({ label: 'Task Title' }),
          priority: field
            .enum({
              label: 'Priority',
              options: [
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ],
            })
            .optional(),
          completed: field.boolean({ label: 'Completed' }).optional(),
        }),
        { label: 'Tasks', description: 'Drag items to reorder them' },
      ),
    }),
  }),
)

/**
 * Form with array field supporting drag-and-drop reordering
 */
export const WithArray: Story = {
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: arrayForm.uiSchema,
    formData: {
      tasks: [
        { title: 'First task', priority: 'high', completed: false },
        { title: 'Second task', priority: 'medium', completed: true },
        { title: 'Third task', priority: 'low', completed: false },
      ],
    },
    onChange: fn(),
  },
}

const simpleArrayForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'simpleArray',
    props: field.object({
      tags: field.array(field.string({ label: 'Tag' }), {
        label: 'Tags',
        description: 'Add tags to categorize the item',
      }),
    }),
  }),
)

/**
 * Form with simple string array
 */
export const WithSimpleArray: Story = {
  args: {
    schema: simpleArrayForm.jsonSchema,
    uiSchema: simpleArrayForm.uiSchema,
    formData: { tags: ['react', 'typescript', 'design-system'] },
    onChange: fn(),
  },
}

const emptyArrayForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'emptyArray',
    props: field.object({
      bookmarks: field.array(
        field.object({
          name: field.string({ label: 'Name' }),
          url: field.string({ label: 'URL' }),
        }),
        {
          label: 'Bookmarks',
          description: 'Your saved bookmarks will appear here',
        },
      ),
    }),
  }),
)

/**
 * Form with empty array showing empty state
 */
export const WithEmptyArray: Story = {
  args: {
    schema: emptyArrayForm.jsonSchema,
    uiSchema: emptyArrayForm.uiSchema,
    formData: { bookmarks: [] },
    onChange: fn(),
  },
}
