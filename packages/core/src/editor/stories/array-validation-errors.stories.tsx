'use client'

import { expect, type userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  createPageDocument,
  type ComponentRegistry,
  type SchemaRegistry,
} from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'

import { EditorStoreProvider } from '../editor-store-context.js'
import { Editor } from '../editor.js'
import { SelectNodeOnMount } from './editor-store.story-fixtures.js'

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
  return (
    <EditorStoreProvider>
      <SelectNodeOnMount nodeId={nodeId} />
      <Editor registry={componentRegistry} doc={doc} />
    </EditorStoreProvider>
  )
}

const meta = preview.meta({
  title: 'Editor/ArrayValidationErrors',
  parameters: { layout: 'fullscreen' },
})

function readErrorBreadcrumbs(ownerDoc: Document) {
  const popup = ownerDoc.body.querySelector('[role="dialog"]')
  if (!popup) throw new Error('errors popover not open')
  return Array.from(
    popup.querySelectorAll<HTMLElement>('[class*="errorItem"]'),
  ).map((el) => el.textContent ?? '')
}

function readItemPreviews(ownerDoc: Document) {
  return Array.from(
    ownerDoc.body.querySelectorAll<HTMLInputElement>(
      'input[readonly][type="button"]',
    ),
  ).map((el) => el.value.trim())
}

type User = ReturnType<typeof userEvent.setup>

async function openErrorBreadcrumbs(ownerDoc: Document, user: User) {
  await user.click(await within(ownerDoc.body).findByLabelText('Errors'))
  return waitFor(() => {
    const list = readErrorBreadcrumbs(ownerDoc)
    expect(list.length).toBeGreaterThan(0)
    return list
  })
}

const dragHandles = (ownerDoc: Document) =>
  Array.from(
    ownerDoc.body.querySelectorAll<HTMLElement>(
      '[aria-label="Drag to reorder"]',
    ),
  )

/**
 * Moves the invalid `(empty)` item to the top with dnd-kit's keyboard sort
 * (Space, ArrowUp until index 0, Space). Retried because a keystroke landing
 * on a stale or defocused handle is silently lost.
 */
function moveEmptyItemToTop(ownerDoc: Document, user: User) {
  return waitFor(async () => {
    const from = readItemPreviews(ownerDoc).indexOf('(empty)')
    if (from > 0) {
      dragHandles(ownerDoc)[from]!.focus()
      await user.keyboard(`[Space]${'[ArrowUp]'.repeat(from)}[Space]`)
    }
    const reordered = readItemPreviews(ownerDoc)
    expect(reordered.length).toBeGreaterThanOrEqual(3)
    expect(reordered[0]).toBe('(empty)')
  })
}

/**
 * Adding an empty entry to an array of items with a required field places
 * the new item at the end of the form state and surfaces a validation
 * error pointing at that index. Reordering the array (drag-handle keyboard
 * sort) must keep the breadcrumb pointing at the moved item, not at its
 * original index.
 */
export const ReorderInvalidItemUpdatesErrorBreadcrumb = meta.story({
  render: renderStory,
  play: async ({ canvasElement, userEvent: user }) => {
    const ownerDoc = canvasElement.ownerDocument

    await user.click(await within(ownerDoc.body).findByLabelText('Add Item'))

    const initial = await openErrorBreadcrumbs(ownerDoc, user)
    expect(initial.some((t) => t.includes('#3'))).toBe(true)

    // Close the popover and wait for it to unmount: closing restores focus
    // to the trigger asynchronously, which would otherwise steal focus from
    // the drag handle right before the keyboard-sort keystrokes.
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(ownerDoc.body.querySelector('[role="dialog"]')).toBeNull()
    })
    await waitFor(() => {
      expect(dragHandles(ownerDoc).length).toBeGreaterThanOrEqual(3)
    })

    await moveEmptyItemToTop(ownerDoc, user)

    const reordered = await openErrorBreadcrumbs(ownerDoc, user)
    expect(reordered.some((t) => t.includes('#1'))).toBe(true)
    expect(reordered.every((t) => !t.includes('#3'))).toBe(true)
  },
})
