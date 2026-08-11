'use client'

import { type ReactNode, memo } from 'react'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  createPageDocument,
  type ComponentRegistry,
  type SchemaRegistry,
} from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'

import {
  findPopoverPopup,
  findRichTextEditorInPopup,
  findVisibleBubbleToolbar,
  openItemPopover,
  openItemPopoverAndFocusDescription,
} from '../__fixtures__/popover-test-helpers.js'
import { EditorStoreProvider } from '../editor-store-context.js'
import { Editor } from '../editor.js'
import { SelectNodeOnMount } from './editor-store.story-fixtures.js'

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

const meta = preview.meta({
  title: 'Editor/PopoverInputFocus',
  parameters: { layout: 'fullscreen' },
})

function renderEditorStory() {
  const { doc, nodeId } = createDocument()
  return (
    <EditorStoreProvider>
      <SelectNodeOnMount nodeId={nodeId} />
      <Editor registry={componentRegistry} doc={doc} />
    </EditorStoreProvider>
  )
}

/**
 * Typing into the middle of the description input next to a richtext field
 * inside an array-item popover must insert the character at the caret, not
 * jump it to the start.
 */
export const PopoverDescriptionKeepsCursor = meta.story({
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
})

/**
 * Clicking a button on the richtext bubble menu must not dismiss the
 * surrounding form popover.
 */
export const RichTextToolbarKeepsPopoverOpen = meta.story({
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

    const boldButton = within(toolbar).getByRole('button', { name: /bold/iu })
    await user.click(boldButton)

    // Popover dismissal happens async (state update + transition), so give
    // it a few frames to settle before asserting it stayed open.
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(findPopoverPopup(ownerDoc)).not.toBeNull()
  },
})

/**
 * The richtext bubble menu must hide when focus moves to a sibling field.
 */
export const RichTextToolbarHidesOnBlur = meta.story({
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
})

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
  return (
    <EditorStoreProvider>
      <SelectNodeOnMount nodeId={nodeId} />
      <Editor registry={emptyRichTextComponentRegistry} doc={doc} />
    </EditorStoreProvider>
  )
}

/**
 * Typing into a richtext field whose Y.XmlFragment is empty must capture
 * every keystroke and preserve focus.
 */
export const EmptyRichTextKeepsFocusOnFirstKeystrokes = meta.story({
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
})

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
  return (
    <EditorStoreProvider>
      <SelectNodeOnMount nodeId={nodeId} />
      <Editor registry={validityGatedComponentRegistry} doc={doc} />
    </EditorStoreProvider>
  )
}

/**
 * Adding a new array item, opening its popover, then typing into the Name
 * input must capture every keystroke. The item is filtered off the canvas
 * until Name becomes non-empty; the first keystroke causes the canvas to
 * mount the item's richtext for the first time, and that concurrent mount
 * must not drop focus from the Name input.
 */
export const TextFieldKeepsFocusWhenSiblingRichTextMounts = meta.story({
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
})
