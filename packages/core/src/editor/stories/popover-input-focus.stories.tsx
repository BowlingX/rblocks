'use client'

import { type ReactNode, memo } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { createPageDocument } from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'

import {
  findPopoverPopup,
  findRichTextEditorInPopup,
  findVisibleBubbleToolbar,
  openItemPopover,
  openItemPopoverAndFocusDescription,
} from '../__fixtures__/popover-test-helpers.js'
import { Editor } from '../editor.js'
import { useEditorStore } from '../store.js'

// Schema used by the cursor-jump and toolbar stories: an array of objects
// each carrying a richtext title and a string description, rendered through
// a canvas component that keys items by index.
const itemsSchema = defineComponent({
  type: 'items',
  displayLabel: 'Items',
  props: field.object({
    items: field.array(
      field.object({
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

const storyRegistry = { items: itemsSchema } satisfies SchemaRegistry

type ItemsProps = PropsOf<typeof itemsSchema>
type ItemProps = NonNullable<ItemsProps['items']>[number]

function ItemComponent({ item }: { item: ItemProps }) {
  return (
    <div>
      <div>{item.title as ReactNode}</div>
      <p>{item.description}</p>
    </div>
  )
}

const MemoItem = memo(ItemComponent)

// Stable array key — keying off an editable value would remount item
// subtrees on every keystroke and break the props-form caret.
function Items({ items }: ItemsProps) {
  return (
    <div>
      {items?.map((item, index) => (
        // oxlint-disable-next-line react/no-array-index-key
        <MemoItem key={index} item={item} />
      ))}
    </div>
  )
}

const componentRegistry: ComponentRegistry<typeof storyRegistry> = {
  items: { schema: itemsSchema, component: Items },
}

function createDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const nodeId = doc.addNode('root', 'items', {
    items: [
      {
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
  doc.setName('Page')
  return { ydoc, doc, nodeId }
}

const meta: Meta = {
  title: 'Editor/PopoverInputFocus',
  parameters: { layout: 'fullscreen' },
}

export default meta
type Story = StoryObj

function renderEditorStory() {
  const { doc, nodeId } = createDocument()
  useEditorStore.setState({ selectedNodeId: nodeId })
  return <Editor registry={componentRegistry} doc={doc} />
}

/**
 * Typing into the middle of the description input next to a richtext field
 * inside an array-item popover must insert the character at the caret, not
 * jump it to the start.
 */
export const PopoverDescriptionKeepsCursor: Story = {
  render: renderEditorStory,
  play: async ({ canvasElement, userEvent }) => {
    const { ownerDoc, user, input } = await openItemPopoverAndFocusDescription(
      canvasElement,
      userEvent,
    )

    // Place caret in the middle of "hello" -> after "he"
    input.setSelectionRange(2, 2)
    expect(ownerDoc.activeElement).toBe(input)
    expect(input.selectionStart).toBe(2)

    await user.keyboard('X')

    expect(input.value).toBe('heXllo')
    expect(input.selectionStart).toBe(3)
  },
}

/**
 * Clicking a button on the richtext bubble menu must not dismiss the
 * surrounding form popover.
 */
export const RichTextToolbarKeepsPopoverOpen: Story = {
  render: renderEditorStory,
  play: async ({ canvasElement, userEvent }) => {
    const { ownerDoc, user } = await openItemPopover(canvasElement, userEvent)
    const editorEl = await findRichTextEditorInPopup(ownerDoc)

    await user.click(editorEl)
    await user.dblClick(editorEl)

    const toolbar = await waitFor(
      () => {
        const t = findVisibleBubbleToolbar(ownerDoc)
        if (!t) throw new Error('visible bubble-menu toolbar not found')
        return t
      },
      { timeout: 2000 },
    )

    const boldButton = within(toolbar).getByRole('button', { name: /bold/i })
    await user.click(boldButton)

    // Popover dismissal happens async (state update + transition), so give
    // it a few frames to settle before asserting it stayed open.
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(findPopoverPopup(ownerDoc)).not.toBeNull()
  },
}

/**
 * The richtext bubble menu must hide when focus moves to a sibling field.
 */
export const RichTextToolbarHidesOnBlur: Story = {
  render: renderEditorStory,
  play: async ({ canvasElement, userEvent }) => {
    const { ownerDoc, body, user } = await openItemPopover(
      canvasElement,
      userEvent,
    )
    const editorEl = await findRichTextEditorInPopup(ownerDoc)

    await user.click(editorEl)
    await user.dblClick(editorEl)

    await waitFor(
      () => {
        if (!findVisibleBubbleToolbar(ownerDoc)) {
          throw new Error('toolbar not visible')
        }
      },
      { timeout: 2000 },
    )

    const descriptionInput = body.getByLabelText('Description')
    await user.click(descriptionInput)

    // Give the bubble menu plugin a chance to re-evaluate.
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(findVisibleBubbleToolbar(ownerDoc)).toBeNull()
  },
}

// Schema with a single richtext field whose Y.XmlFragment starts empty.
const emptyRichTextSchema = defineComponent({
  type: 'emptyRichText',
  displayLabel: 'Empty richtext',
  props: field.object({
    body: field.richtext({ label: 'Body' }),
  }),
})

const emptyRichTextRegistry = {
  emptyRichText: emptyRichTextSchema,
} satisfies SchemaRegistry

function EmptyRichTextComponent({ body }: PropsOf<typeof emptyRichTextSchema>) {
  return <div data-testid="canvas-body">{body as ReactNode}</div>
}

const emptyRichTextComponentRegistry: ComponentRegistry<
  typeof emptyRichTextRegistry
> = {
  emptyRichText: {
    schema: emptyRichTextSchema,
    component: EmptyRichTextComponent,
  },
}

function renderEmptyRichTextStory() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: emptyRichTextRegistry })
  const nodeId = doc.addNode('root', 'emptyRichText', {})
  doc.setName('Page')
  useEditorStore.setState({ selectedNodeId: nodeId })
  return <Editor registry={emptyRichTextComponentRegistry} doc={doc} />
}

/**
 * Typing into a richtext field whose Y.XmlFragment is empty must capture
 * every keystroke and preserve focus.
 */
export const EmptyRichTextKeepsFocusOnFirstKeystrokes: Story = {
  render: renderEmptyRichTextStory,
  play: async ({ canvasElement, userEvent }) => {
    const ownerDoc = canvasElement.ownerDocument

    const findEditor = () => {
      const el = ownerDoc.body.querySelector<HTMLElement>(
        '[data-field-type="richtext"] [contenteditable="true"]',
      )
      if (!el) throw new Error('richtext editor not found')
      return el
    }

    const editorEl = await waitFor(findEditor)

    await userEvent.click(editorEl)
    expect(ownerDoc.activeElement).toBe(editorEl)

    await userEvent.keyboard('ab')

    expect(ownerDoc.activeElement).toBe(editorEl)
    expect(editorEl.textContent).toBe('ab')
  },
}

// Schema for the validity-gated story: array of {name, body} where the
// canvas only mounts items whose required `name` is non-empty, so a fresh
// item is filtered out until its Name field is filled.
const validityGatedSchema = defineComponent({
  type: 'validityGated',
  displayLabel: 'Validity-gated',
  props: field.object({
    items: field.array(
      field.object({
        name: field.string({ label: 'Name' }),
        body: field.richtext({ label: 'Body' }),
      }),
      { label: 'Items' },
    ),
  }),
})

const validityGatedRegistry = {
  validityGated: validityGatedSchema,
} satisfies SchemaRegistry

type ValidityGatedProps = PropsOf<typeof validityGatedSchema>
type ValidityGatedItem = NonNullable<ValidityGatedProps['items']>[number]

function ValidityGatedItemRow({ item }: { item: ValidityGatedItem }) {
  return (
    <div>
      <span data-testid="canvas-name">{item.name}</span>
      <div data-testid="canvas-body">{item.body as ReactNode}</div>
    </div>
  )
}

function ValidityGatedComponent({ items }: ValidityGatedProps) {
  return (
    <div>
      {items
        ?.filter((item) => Boolean(item.name))
        .map((item) => (
          <ValidityGatedItemRow key={item.__id} item={item} />
        ))}
    </div>
  )
}

const validityGatedComponentRegistry: ComponentRegistry<
  typeof validityGatedRegistry
> = {
  validityGated: {
    schema: validityGatedSchema,
    component: ValidityGatedComponent,
  },
}

function renderValidityGatedStory() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: validityGatedRegistry })
  const nodeId = doc.addNode('root', 'validityGated', {
    items: [],
  })
  doc.setName('Page')
  useEditorStore.setState({ selectedNodeId: nodeId })
  return <Editor registry={validityGatedComponentRegistry} doc={doc} />
}

/**
 * Adding a new array item, opening its popover, then typing into the Name
 * input must capture every keystroke. The item is filtered off the canvas
 * until Name becomes non-empty; the first keystroke causes the canvas to
 * mount the item's richtext for the first time, and that concurrent mount
 * must not drop focus from the Name input.
 */
export const TextFieldKeepsFocusWhenSiblingRichTextMounts: Story = {
  render: renderValidityGatedStory,
  play: async ({ canvasElement, userEvent }) => {
    const ownerDoc = canvasElement.ownerDocument

    const canvasIframe = await waitFor(() => {
      const f = ownerDoc.querySelector<HTMLIFrameElement>(
        '[data-testid="canvas-iframe"]',
      )
      if (!f?.contentDocument) throw new Error('canvas iframe not ready')
      return f
    })
    const canvasDoc = canvasIframe.contentDocument!
    const body = within(ownerDoc.body)

    const addItem = (await waitFor(() =>
      body.getByLabelText('Add Item'),
    )) as HTMLButtonElement

    await userEvent.click(addItem)

    await openItemPopover(canvasElement, userEvent)

    const input = (await waitFor(() =>
      body.getByLabelText('Name'),
    )) as HTMLInputElement

    await userEvent.click(input)

    await userEvent.keyboard('ab')

    await waitFor(() => {
      if (!canvasDoc.querySelector('[data-testid="canvas-body"]')) {
        throw new Error('canvas-body did not mount')
      }
    })

    expect(ownerDoc.activeElement).toBe(input)
    expect(input.value).toBe('ab')
  },
}
