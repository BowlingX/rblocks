import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { ComponentRegistry } from '#cms'

import { createPageDocument } from '#cms'
import { ComponentPropsForm, useEditorStore } from '#editor'
import { createCustomField, defineComponent, field } from '#schema'
import {
  type CustomControlProps,
  CustomControlProvider,
  defineCustomControls,
} from '#ui/form/json-form/json-form.jsx'

import { openItemPopoverAndFocusDescription } from '../__fixtures__/popover-test-helpers.js'

const renderCounts = new Map<string, number>()

function CountingControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string>) {
  renderCounts.set(id, (renderCounts.get(id) ?? 0) + 1)
  return (
    <input
      id={id}
      type="text"
      value={value ?? ''}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      data-testid={`counting-control-${id}`}
    />
  )
}

const customControls = defineCustomControls({
  counter: CountingControl,
})

const customField = createCustomField<typeof customControls>()

const rerenderSchema = defineComponent({
  type: 'rerenderTest',
  props: field.object({
    items: field.array(
      customField(field.string(), {
        label: 'Item',
        control: { name: 'counter' },
      }),
      { label: 'Items' },
    ),
  }),
})

const rerenderRegistry = {
  rerenderTest: rerenderSchema,
} as const

const DummyComponent = () => null

const componentRegistry: ComponentRegistry<typeof rerenderRegistry> = {
  rerenderTest: { schema: rerenderSchema, component: DummyComponent },
}

declare global {
  interface Window {
    __renderCounts?: Map<string, number>
  }
}

function createTestState(itemCount: number) {
  renderCounts.clear()
  if (typeof window !== 'undefined') window.__renderCounts = renderCounts

  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: rerenderRegistry })
  const items = Array.from({ length: itemCount }, (_, i) => `item-${i}`)
  const nodeId = doc.addNode('root', 'rerenderTest', { items })
  useEditorStore.setState({ selectedNodeId: nodeId })
  return { doc, nodeId }
}

const meta: Meta = {
  title: 'Editor/PropsForm/Rerender',
  parameters: { layout: 'padded' },
}

export default meta

type Story = StoryObj

/**
 * Verifies that editing one array item only re-renders that item's custom
 * control, not the controls of unrelated sibling items. Relies on
 * `getFormSnapshot` returning the same reference for unchanged sub-trees so
 * memoization (where applicable) can short-circuit.
 */
export const SiblingItemsDoNotRerender: Story = {
  render: () => {
    const { doc } = createTestState(5)
    return (
      <CustomControlProvider controls={customControls}>
        <ComponentPropsForm doc={doc} registry={componentRegistry} />
      </CustomControlProvider>
    )
  },
  play: async ({ canvasElement }) => {
    await assertSiblingItemsDoNotRerender(canvasElement)
  },
}

async function waitForItemsMounted(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await waitFor(() => {
    expect(canvas.getByText('Items')).toBeInTheDocument()
  })
  // All 5 items render inline (string items, not objects → no popover).
  const inputs = await canvas.findAllByTestId(/^counting-control-root_items_/)
  expect(inputs).toHaveLength(5)
  return inputs as HTMLInputElement[]
}

function expectRenderCountUnchanged(
  baseline: ReadonlyMap<string, number>,
  ids: readonly string[],
) {
  for (const id of ids) {
    expect(renderCounts.get(id) ?? 0).toBe(baseline.get(id) ?? 0)
  }
}

async function assertSiblingItemsDoNotRerender(canvasElement: HTMLElement) {
  const inputs = await waitForItemsMounted(canvasElement)
  const baseline = new Map(renderCounts)

  await userEvent.type(inputs[2]!, 'X')
  await waitFor(() => {
    expect(inputs[2]!.value).toContain('X')
  })

  // Item 2 should have re-rendered after the edit.
  expect(renderCounts.get('root_items_2')!).toBeGreaterThan(
    baseline.get('root_items_2') ?? 0,
  )

  // Sibling items should NOT have re-rendered: their formData sub-trees keep
  // the same reference across the edit (thanks to getFormSnapshot caching),
  // and ArrayFieldItemTemplate's memoization preserves identity downstream.
  expectRenderCountUnchanged(baseline, [
    'root_items_0',
    'root_items_1',
    'root_items_3',
    'root_items_4',
  ])
}

const objectArraySchema = defineComponent({
  type: 'objectArrayTest',
  props: field.object({
    items: field.array(
      field.object({
        icon: field.enum({
          label: 'Icon',
          options: [
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ],
        }),
        iconColor: field.color({ label: 'Icon Color' }).optional(),
        title: field.richtext({
          label: 'Title',
          singleBlock: { tag: 'paragraph' },
        }),
        description: field.string({ label: 'Description' }),
      }),
      { label: 'Items' },
    ),
  }),
})

const objectArrayRegistry = { objectArrayTest: objectArraySchema } as const

const objectArrayComponentRegistry: ComponentRegistry<
  typeof objectArrayRegistry
> = {
  objectArrayTest: { schema: objectArraySchema, component: DummyComponent },
}

/**
 * Reproduction for the focus-loss bug: typing into a text input that lives
 * inside an object item of an array (rendered as a popover at depth 2+) must
 * not blur the input on each keystroke. The object also contains a richtext
 * field, which is the variant we've seen the bug on.
 */
export const ArrayInputKeepsFocus: Story = {
  render: () => {
    const ydoc = new Y.Doc()
    const doc = createPageDocument({ ydoc, registry: objectArrayRegistry })
    const nodeId = doc.addNode('root', 'objectArrayTest', {
      items: [
        {
          icon: 'a',
          title: {
            type: 'doc',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'Title' }] },
            ],
          },
          description: 'hello',
        },
      ],
    })
    useEditorStore.setState({ selectedNodeId: nodeId })
    return (
      <ComponentPropsForm doc={doc} registry={objectArrayComponentRegistry} />
    )
  },
  play: async ({ canvasElement, userEvent }) => {
    const { ownerDoc, user, input } = await openItemPopoverAndFocusDescription(
      canvasElement,
      userEvent,
    )

    expect(ownerDoc.activeElement).toBe(input)

    for (const char of 'XYZ') {
      // oxlint-disable-next-line no-await-in-loop
      await user.keyboard(char)
      expect(ownerDoc.activeElement).toBe(input)
    }

    expect(input.value).toBe('helloXYZ')
  },
}
