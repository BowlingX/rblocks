'use client'

import { expect, waitFor, within } from 'storybook/test'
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

/**
 * Adding an empty entry to an array of items with a required field places
 * the new item at the end of the form state and surfaces a validation
 * error pointing at that index. Reordering the array (drag-handle keyboard
 * sort) must keep the breadcrumb pointing at the moved item, not at its
 * original index.
 */
export const ReorderInvalidItemUpdatesErrorBreadcrumb = meta.story({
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

    // Close the popover and wait for it to unmount: closing restores focus
    // to the trigger asynchronously, which would otherwise steal focus from
    // the drag handle right before the keyboard-sort keystrokes.
    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      if (ownerDoc.body.querySelector('[role="dialog"]')) {
        throw new Error('errors popover still open')
      }
    })

    await waitFor(() => {
      const list = ownerDoc.body.querySelectorAll(
        '[aria-label="Drag to reorder"]',
      )
      if (list.length < 3) {
        throw new Error(`expected 3 drag handles, got ${list.length}`)
      }
    })

    // Reorder via dnd-kit's keyboard sortable controls: focus the drag
    // handle of the invalid item (`(empty)` is the placeholder shown by
    // `<ObjectPreview>` when the first own-property is blank), Space to
    // activate, ArrowUp until position 0, Space to drop. Retried because a
    // keystroke landing on a stale or defocused handle is silently lost.
    await waitFor(async () => {
      const previews = readItemPreviews(ownerDoc)
      const from = previews.indexOf('(empty)')
      if (from > 0) {
        const handle = Array.from(
          ownerDoc.body.querySelectorAll<HTMLElement>(
            '[aria-label="Drag to reorder"]',
          ),
        )[from]!
        handle.focus()
        await userEvent.keyboard(`[Space]${'[ArrowUp]'.repeat(from)}[Space]`)
      }
      const reorderedPreviews = readItemPreviews(ownerDoc)
      if (reorderedPreviews.length < 3 || reorderedPreviews[0] !== '(empty)') {
        throw new Error(`reorder failed: ${JSON.stringify(reorderedPreviews)}`)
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
})
