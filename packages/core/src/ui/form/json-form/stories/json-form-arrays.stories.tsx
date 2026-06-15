import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Arrays',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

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
export const WithArray = meta.story({
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: arrayForm.uiSchema,
    validator: arrayForm.validator,
    formData: {
      tasks: [
        { title: 'First task', priority: 'high', completed: false },
        { title: 'Second task', priority: 'medium', completed: true },
        { title: 'Third task', priority: 'low', completed: false },
      ],
    },
    onChange: fn(),
  },
})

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
export const WithSimpleArray = meta.story({
  args: {
    schema: simpleArrayForm.jsonSchema,
    uiSchema: simpleArrayForm.uiSchema,
    validator: simpleArrayForm.validator,
    formData: { tags: ['react', 'typescript', 'design-system'] },
    onChange: fn(),
  },
})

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
export const WithEmptyArray = meta.story({
  args: {
    schema: emptyArrayForm.jsonSchema,
    uiSchema: emptyArrayForm.uiSchema,
    validator: emptyArrayForm.validator,
    formData: { bookmarks: [] },
    onChange: fn(),
  },
})

const virtualizedNavForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'virtualizedNav',
    props: field.object({
      tasks: field.array(
        field.object({
          title: field.string({ label: 'Title' }),
          details: field.object({
            description: field.string({ label: 'Description' }),
          }),
        }),
        { label: 'Tasks' },
      ),
    }),
  }),
)

const FAR_INDEX = 80
const TARGET_ERROR = 'Description is required'

const longTaskList = Array.from({ length: 100 }, (_, i) => ({
  title: `Task ${i + 1}`,
  details: {
    description: i === FAR_INDEX ? '' : `Description for task ${i + 1}`,
  },
}))

/**
 * Verifies the navigation flow when an erroring field lives in a virtualized-out
 * array item: clicking the error must (1) ask the array's virtualizer to scroll
 * the target item into view, mounting its popover trigger, then (2) expand each
 * popover container along the path until the target field is rendered and focused.
 */
export const VirtualizedNavigationToFarItemError = meta.story({
  args: {
    schema: virtualizedNavForm.jsonSchema,
    uiSchema: virtualizedNavForm.uiSchema,
    validator: virtualizedNavForm.validator,
    formData: { tasks: longTaskList },
    extraErrors: {
      tasks: {
        [String(FAR_INDEX)]: {
          details: {
            description: { __errors: [TARGET_ERROR] },
          },
        },
      },
    } as Record<string, unknown>,
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ height: 400, overflow: 'auto' }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'padded',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Tasks')).toBeInTheDocument()
    })

    expect(
      canvasElement.querySelector(`#root_tasks_${FAR_INDEX}`),
    ).not.toBeInTheDocument()

    const errorTrigger = await canvas.findByRole('button', { name: /errors/iu })
    await userEvent.click(errorTrigger)

    const errorButton = await body.findByRole('button', {
      name: new RegExp(TARGET_ERROR, 'iu'),
    })
    await userEvent.click(errorButton)

    await waitFor(
      () => {
        expect(
          canvasElement.querySelector(`#root_tasks_${FAR_INDEX}`),
        ).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    await waitFor(
      () => {
        const descInput = body.getByRole('textbox', { name: /Description/u })
        expect(descInput).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
  },
})
