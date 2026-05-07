'use client'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { createPageDocument } from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'

import { Editor } from '../editor.js'
import { useEditorStore } from '../store.js'

// Schema for the reorder-validation story: an array of objects whose only
// field is required, so an empty entry is invalid until its name is filled.
const itemsSchema = defineComponent({
  type: 'errorReorderItems',
  displayLabel: 'Items',
  props: field.object({
    items: field.array(
      field.object({
        name: field.string({ label: 'Name' }),
      }),
      { label: 'Items' },
    ),
  }),
})

const storyRegistry = {
  errorReorderItems: itemsSchema,
} satisfies SchemaRegistry

type ItemsProps = PropsOf<typeof itemsSchema>

function ItemsComponent({ items }: ItemsProps) {
  return (
    <ul>
      {items?.map((item) => (
        <li key={item.__id}>{item.name}</li>
      ))}
    </ul>
  )
}

const componentRegistry: ComponentRegistry<typeof storyRegistry> = {
  errorReorderItems: { schema: itemsSchema, component: ItemsComponent },
}

function renderStory() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const nodeId = doc.addNode('root', 'errorReorderItems', {
    items: [{ name: 'First' }, { name: 'Second' }],
  })
  doc.setName('Page')
  useEditorStore.setState({ selectedNodeId: nodeId })
  return <Editor registry={componentRegistry} doc={doc} />
}

const meta: Meta = {
  title: 'Editor/ArrayValidationErrors',
  parameters: { layout: 'fullscreen' },
}

export default meta
type Story = StoryObj

function readErrorBreadcrumbs(ownerDoc: Document): string[] {
  const popup = ownerDoc.body.querySelector('[role="dialog"]')
  if (!popup) throw new Error('errors popover not open')
  return Array.from(
    popup.querySelectorAll<HTMLElement>('[class*="errorItem"]'),
  ).map((el) => el.textContent ?? '')
}

function readItemPreviews(ownerDoc: Document): string[] {
  return Array.from(
    ownerDoc.body.querySelectorAll<HTMLInputElement>(
      'input[readonly][type="button"]',
    ),
  ).map((el) => el.value.trim())
}

/**
 * Adding an empty entry to an array of items with a required field places
 * the new item at the end of the form state and surfaces a validation
 * error pointing at that index. Reordering the array (drag-handle keyboard
 * sort) must keep the breadcrumb pointing at the moved item, not at its
 * original index.
 */
export const ReorderInvalidItemUpdatesErrorBreadcrumb: Story = {
  render: renderStory,
  play: async ({ canvasElement, userEvent }) => {
    const ownerDoc = canvasElement.ownerDocument
    const body = within(ownerDoc.body)

    const addItem = (await waitFor(() =>
      body.getByLabelText('Add Item'),
    )) as HTMLButtonElement
    await userEvent.click(addItem)

    const errorsTrigger = (await waitFor(() =>
      body.getByLabelText('Errors'),
    )) as HTMLButtonElement
    await userEvent.click(errorsTrigger)

    const initial = await waitFor(() => {
      const list = readErrorBreadcrumbs(ownerDoc)
      if (list.length === 0) throw new Error('no errors yet in popover')
      return list
    })
    expect(initial.some((t) => t.includes('#3'))).toBe(true)

    // Close the popover so the dialog doesn't intercept subsequent
    // pointer/keyboard events while we drive the dnd-kit drag handle.
    await userEvent.keyboard('{Escape}')

    // Reorder via dnd-kit's keyboard sortable controls: focus the drag
    // handle of the last item (the just-added invalid one), Space to
    // activate, ArrowUp twice to move it to position 0, Space to drop.
    const dragHandles = await waitFor(() => {
      const list = Array.from(
        ownerDoc.body.querySelectorAll<HTMLElement>(
          '[aria-label="Drag to reorder"]',
        ),
      )
      if (list.length < 3) {
        throw new Error(`expected 3 drag handles, got ${list.length}`)
      }
      return list
    })
    const lastHandle = dragHandles.at(-1)!
    lastHandle.focus()
    await userEvent.keyboard('[Space]')
    await userEvent.keyboard('[ArrowUp]')
    await userEvent.keyboard('[ArrowUp]')
    await userEvent.keyboard('[Space]')

    // Sanity-check that the keyboard dnd reordered the form's item list:
    // `(empty)` is the placeholder shown by `<ObjectPreview>` when the
    // first own-property is blank, so the previously-empty item sitting
    // at index 0 means the move fired.
    await waitFor(() => {
      const previews = readItemPreviews(ownerDoc)
      if (previews.length < 3 || previews[0] !== '(empty)') {
        throw new Error(`reorder failed: ${JSON.stringify(previews)}`)
      }
    })

    const errorsTriggerAfter = (await waitFor(() =>
      body.getByLabelText('Errors'),
    )) as HTMLButtonElement
    await userEvent.click(errorsTriggerAfter)

    const reordered = await waitFor(() => {
      const list = readErrorBreadcrumbs(ownerDoc)
      if (list.length === 0) throw new Error('no errors after reorder')
      return list
    })
    expect(reordered.some((t) => t.includes('#1'))).toBe(true)
    expect(reordered.every((t) => !t.includes('#3'))).toBe(true)
  },
}
