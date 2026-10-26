import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { FormPane } from '#ui/form/form-pane'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { Panel } from '#ui/panel'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Arrays',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
  args: { idPrefix: 'root' },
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getAllByRole('button', { name: /reorder/iu })).toHaveLength(
        3,
      )
    })
  },
})

const TASK_ROWS = {
  tasks: [
    { title: 'First task', priority: 'high', completed: false },
    { title: 'Second task', priority: 'medium', completed: true },
  ],
}

function expectNoReorderAffordance(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  return waitFor(() => {
    expect(canvas.getByText('Tasks')).toBeInTheDocument()
    expect(canvas.queryByRole('button', { name: /reorder/iu })).toBeNull()
  })
}

/**
 * A read-only array must not offer drag-and-drop: the reorder would appear to
 * work and then be discarded, since nothing can be saved.
 */
export const ReadonlyArrayCannotReorder = meta.story({
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: arrayForm.uiSchema,
    validator: arrayForm.validator,
    formData: TASK_ROWS,
    readonly: true,
    onChange: fn(),
  },
  play: ({ canvasElement }) => expectNoReorderAffordance(canvasElement),
})

/**
 * `orderable: false` takes the drag handle away without making the array
 * read-only — copy and remove stay available.
 */
export const NonOrderableArrayCannotReorder = meta.story({
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: {
      ...arrayForm.uiSchema,
      tasks: {
        ...arrayForm.uiSchema['tasks'],
        'ui:options': {
          ...arrayForm.uiSchema['tasks']?.['ui:options'],
          orderable: false,
        },
      },
    },
    validator: arrayForm.validator,
    formData: TASK_ROWS,
    onChange: fn(),
  },
  play: ({ canvasElement }) => expectNoReorderAffordance(canvasElement),
})

/**
 * `previewField` names the item property shown on the collapsed row, so the
 * label does not depend on which property happens to come first. An enum
 * value previews as its option label.
 */
export const PreviewFieldLabelsRows = meta.story({
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: {
      ...arrayForm.uiSchema,
      tasks: {
        ...arrayForm.uiSchema['tasks'],
        'ui:options': {
          ...arrayForm.uiSchema['tasks']?.['ui:options'],
          previewField: 'priority',
        },
      },
    },
    validator: arrayForm.validator,
    formData: TASK_ROWS,
    onChange: fn(),
  },
  play: ({ canvasElement }) =>
    waitFor(() => {
      expect(
        within(canvasElement).getByDisplayValue('High'),
      ).toBeInTheDocument()
    }),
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

const checkoutForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'checkout',
    props: field.object({
      steps: field
        .array(field.object({ title: field.string({ label: 'Title' }) }), {
          label: 'Steps',
        })
        .default([
          { title: 'Cart' },
          { title: 'Shipping' },
          { title: 'Payment' },
        ]),
    }),
  }),
)

function ControlledCheckout() {
  const [formData, setFormData] = useState<Record<string, unknown>>()
  return (
    <JsonForm<Record<string, unknown>>
      schema={checkoutForm.jsonSchema}
      uiSchema={checkoutForm.uiSchema}
      validator={checkoutForm.validator}
      formData={formData}
      onChange={(event) => {
        if (event.formData) setFormData(event.formData)
      }}
    />
  )
}

function virtualRows(canvasElement: HTMLElement) {
  const rows = [
    ...canvasElement.querySelectorAll('[data-index]'),
  ] as HTMLElement[]
  const container = rows[0]?.parentElement ?? null
  const containerTop = container?.getBoundingClientRect().top ?? 0
  return {
    container,
    slots: rows
      .map((row) => {
        const rect = row.getBoundingClientRect()
        return {
          row,
          index: Number(row.dataset['index']),
          start: rect.top - containerTop,
          height: rect.height,
        }
      })
      .toSorted((a, b) => a.index - b.index),
  }
}

function rowValues(canvasElement: HTMLElement) {
  return virtualRows(canvasElement).slots.map(
    (slot) => slot.row.querySelector('input')?.value ?? '',
  )
}

async function clickRowButton(
  canvasElement: HTMLElement,
  name: RegExp,
  index: number,
) {
  const buttons = within(canvasElement).getAllByRole('button', { name })
  await userEvent.click(buttons.at(index)!)
}

/** Rows added after removing defaulted rows stay empty instead of resurfacing the schema default. */
export const RemovedDefaultRowsStayRemoved = meta.story({
  render: () => <ControlledCheckout />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(rowValues(canvasElement)).toEqual(['Cart', 'Shipping', 'Payment'])
    })

    await clickRowButton(canvasElement, /remove/iu, 2)
    await clickRowButton(canvasElement, /remove/iu, 1)
    await waitFor(() => expect(rowValues(canvasElement)).toEqual(['Cart']))

    const addButton = canvas.getByRole('button', { name: /add item/iu })
    await userEvent.click(addButton)
    await userEvent.click(addButton)

    await waitFor(() => {
      const values = rowValues(canvasElement)
      expect(values).toHaveLength(3)
      expect(values[0]).toBe('Cart')
      expect(values[1]).not.toMatch(/Shipping|Payment/u)
      expect(values[2]).not.toMatch(/Shipping|Payment/u)
    })
  },
})

function expectContiguous(slots: ReturnType<typeof virtualRows>['slots']) {
  for (let i = 1; i < slots.length; i++) {
    const prev = slots[i - 1]!
    expect(slots[i]!.index).toBe(prev.index + 1)
    expect(
      Math.abs(slots[i]!.start - (prev.start + prev.height)),
    ).toBeLessThanOrEqual(1)
  }
}

function expectVirtualizedHeightInSync(
  canvasElement: HTMLElement,
  expectedRows: number,
) {
  return waitFor(() => {
    const { container, slots } = virtualRows(canvasElement)
    expect(slots).toHaveLength(expectedRows)
    expectContiguous(slots)
    const last = slots.at(-1)!
    const containerHeight = container!.getBoundingClientRect().height
    expect(
      Math.abs(containerHeight - (last.start + last.height)),
    ).toBeLessThanOrEqual(1)
  })
}

/** Copying and removing rows keeps the virtualized container's height in sync with the rendered rows. */
export const CopyKeepsVirtualizedHeightInSync = meta.story({
  render: () => <ControlledCheckout />,
  play: async ({ canvasElement }) => {
    await expectVirtualizedHeightInSync(canvasElement, 3)

    await clickRowButton(canvasElement, /copy/iu, 0)
    await clickRowButton(canvasElement, /copy/iu, 0)
    await expectVirtualizedHeightInSync(canvasElement, 5)

    await clickRowButton(canvasElement, /remove/iu, 4)
    await clickRowButton(canvasElement, /remove/iu, 3)
    await clickRowButton(canvasElement, /remove/iu, 2)
    await expectVirtualizedHeightInSync(canvasElement, 2)
  },
})

const pageScrollForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'pageScroll',
    props: field.object({
      tasks: field.array(
        field.object({ title: field.string({ label: 'Title' }) }),
        { label: 'Tasks' },
      ),
    }),
  }),
)

const pageScrollTasks = Array.from({ length: 30 }, (_, i) => ({
  title: `Task ${i + 1}`,
}))

function expectRenderedRowsContiguous(canvasElement: HTMLElement) {
  const { slots } = virtualRows(canvasElement)
  expect(slots.length).toBeGreaterThan(0)
  expectContiguous(slots)
}

/** On a document-scrolled page the array windows against the live window scroll: far rows mount once scrolled into view, and copying keeps the rendered rows contiguous. */
export const PageScrolledArrayTracksWindowScroll = meta.story({
  args: {
    schema: pageScrollForm.jsonSchema,
    uiSchema: pageScrollForm.uiSchema,
    validator: pageScrollForm.validator,
    formData: { tasks: pageScrollTasks },
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div>
        <div style={{ height: 1600 }} />
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const win = canvasElement.ownerDocument.defaultView!
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByText('Tasks')).toBeInTheDocument()
      expect(canvasElement.querySelector('[data-index]')).toBeTruthy()
    })
    expect(canvasElement.querySelector('[data-index="29"]')).toBeNull()

    const container = virtualRows(canvasElement).container!
    const containerBottom =
      container.getBoundingClientRect().bottom + win.scrollY
    win.scrollTo(0, containerBottom - win.innerHeight + 40)

    await waitFor(() => {
      expect(canvasElement.querySelector('[data-index="29"]')).toBeTruthy()
      expect(canvasElement.querySelector('[data-index="0"]')).toBeNull()
    })
    expectRenderedRowsContiguous(canvasElement)

    await clickRowButton(canvasElement, /copy/iu, -1)
    await waitFor(() => {
      expect(canvasElement.querySelector('[data-index="30"]')).toBeTruthy()
    })
    expectRenderedRowsContiguous(canvasElement)
  },
})

const collapsibleAboveForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'collapsibleAbove',
    props: field.object({
      navItems: field.array(
        field.object({ label: field.string({ label: 'Label' }) }),
        { label: 'Navigation items' },
      ),
      topBar: field.object(
        {
          phone: field.string({ label: 'Phone' }),
          email: field.string({ label: 'Email' }),
          bookingLabel: field.string({ label: 'Booking label' }),
          bookingUrl: field.string({ label: 'Booking URL' }),
          language: field.string({ label: 'Language' }),
        },
        { label: 'Top bar' },
      ),
    }),
  }),
)

/** Collapsing a panel above the array re-windows its rows against the list's new position. */
export const CollapsingPanelAboveRewindowsRows = meta.story({
  args: {
    schema: collapsibleAboveForm.jsonSchema,
    uiSchema: collapsibleAboveForm.uiSchema,
    validator: collapsibleAboveForm.validator,
    formData: {
      navItems: Array.from({ length: 5 }, (_, i) => ({
        label: `Item ${i + 1}`,
      })),
    },
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div data-testid="scroller" style={{ height: 200, overflow: 'auto' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvasElement.querySelector('[data-index="0"]')).toBeTruthy()
    })
    expect(canvasElement.querySelector('[data-index="4"]')).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: /top bar/iu }))
    await waitFor(() => expect(canvas.queryByLabelText('Phone')).toBeNull())

    const scroller = canvas.getByTestId('scroller')
    scroller.scrollTop = scroller.scrollHeight

    await waitFor(() => {
      expect(canvasElement.querySelector('[data-index="4"]')).toBeTruthy()
    })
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

/** Inside a framing panel such as the inspector, the last array section shares the frame's bottom edge. */
export const LastSectionInPanel = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header title="Inspector" />
      <Panel.Body>
        <JsonForm
          idPrefix="root"
          schema={arrayForm.jsonSchema}
          uiSchema={arrayForm.uiSchema}
          validator={arrayForm.validator}
          formData={{ tasks: [{ title: 'One' }] }}
        />
      </Panel.Body>
    </Panel.Root>
  ),
  play: async ({ canvasElement }) => {
    const section = (await within(canvasElement).findByText('Tasks')).closest(
      '[data-cmp="Panel"]',
    )!
    expect(getComputedStyle(section).marginBottom).toBe('-1px')
  },
})

const entryForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'entry',
    props: field.object({
      role: field.string({ label: 'Role' }),
      highlights: field.array(field.string({ label: 'Highlight' }), {
        label: 'Highlights',
      }),
    }),
  }),
)

/** In a form pane, an array section after the fields gets the same separator as any other section, even though the form wraps its panel in a field element. */
export const ArrayAfterFieldsInFormPane = meta.story({
  render: () => (
    <FormPane.Root>
      <FormPane.Body>
        <JsonForm
          idPrefix="root"
          title="Entry"
          schema={entryForm.jsonSchema}
          uiSchema={entryForm.uiSchema}
          validator={entryForm.validator}
          formData={{ role: 'Engineer', highlights: ['One', 'Two'] }}
        />
      </FormPane.Body>
    </FormPane.Root>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const section = (await canvas.findByText('Highlights')).closest(
      '.rjsf-field',
    )!
    const fields = canvas.getByText('Entry').closest('[data-cmp="Panel"]')!
    await expect(getComputedStyle(section).borderTopWidth).toBe('1px')
    await expect(getComputedStyle(fields).borderTopWidth).toBe('0px')
  },
})
