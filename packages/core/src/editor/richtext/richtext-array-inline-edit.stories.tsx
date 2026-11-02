'use client'

import type { ReactNode } from 'react'

import { expect, userEvent, waitFor } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  PageRenderer,
  createPageDocument,
} from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import {
  startInlineEditing,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'
import { editorRichTextActivation } from './editor-richtext-activation.js'
import { getActiveRichTextEditingStore } from './richtext-store-context.js'

const arraySchema = defineComponent({
  type: 'richTextList',
  props: field.object({
    items: field.array(
      field.object({
        body: field.richtext({
          label: 'Body',
          singleBlock: { tag: 'paragraph' },
        }),
      }),
      { label: 'Items' },
    ),
  }),
})

type ArrayProps = PropsOf<typeof arraySchema>

const IFRAME_ID = 'array-page'

function RichTextList({ items }: ArrayProps) {
  return (
    <div>
      {items?.map((item, index) => (
        <div key={item.__id ?? index} data-testid={`item-${index}`}>
          {item.body as ReactNode}
        </div>
      ))}
    </div>
  )
}

const schemaRegistry = {
  richTextList: arraySchema,
} satisfies SchemaRegistry

const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  richTextList: { schema: arraySchema, component: RichTextList },
}

function createArrayDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  const nodeId = doc.addNode('root', 'richTextList', {
    items: [
      { body: pm.doc(pm.p('Alpha')) },
      { body: pm.doc(pm.p('Bravo')) },
      { body: pm.doc(pm.p('Charlie')) },
    ],
  })
  return { ydoc, doc, nodeId }
}

const setup = createArrayDocument()
const undoManagerDoc = new Y.Doc()
const storyUndoManager = new Y.UndoManager(undoManagerDoc.getMap('undo'))

function StoryWrapper() {
  return (
    <CanvasRichtextStoryShell
      doc={setup.doc}
      undoManager={storyUndoManager}
      iframeId={IFRAME_ID}
    >
      <PageRenderer
        doc={setup.doc}
        registry={componentRegistry}
        richTextActivation={editorRichTextActivation}
      />
    </CanvasRichtextStoryShell>
  )
}

const meta = preview.meta({
  title: 'Editor/RichText Array Inline Edit',
  parameters: { layout: 'fullscreen' },
})

interface ItemWithId {
  __id?: string
}

function itemIds() {
  const props = setup.doc.getNodeProps(setup.nodeId) as unknown as {
    items: ItemWithId[]
  }
  return props.items.map((item) => item.__id)
}

function fragmentText(fieldPath: string) {
  const fragment = setup.doc.getRichTextFragment(setup.nodeId, fieldPath)
  return fragment?.toString() ?? ''
}

function expectTexts(text: string | null | undefined, ...words: string[]) {
  for (const word of words) expect(text).toContain(word)
}

async function moveLastItemFirst(iframeDoc: Document) {
  const props = setup.doc.getNodeProps(setup.nodeId) as unknown as {
    toJSON(): { items: unknown[] }
    items: unknown[]
  }
  const [first, second, third] = props.toJSON().items
  props.items = [third, first, second]

  await waitFor(
    () =>
      expect(
        iframeDoc.querySelector('[data-testid="item-0"]')?.textContent,
      ).toContain('Charlie'),
    { timeout: 5000 },
  )
}

/**
 * Reorders a richtext array, then double-clicks the moved item and types into
 * it. Asserts the inline editor edits the moved item's own fragment, not the
 * element previously at that position.
 */
export const EditsMovedArrayItem = meta.story({
  render: () => <StoryWrapper />,
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const iframeDoc = iframeEl.contentDocument!

    await waitFor(
      () => {
        expect(
          iframeDoc.querySelectorAll('.ProseMirror').length,
        ).toBeGreaterThanOrEqual(3)
        expectTexts(iframeDoc.body.textContent, 'Alpha', 'Bravo', 'Charlie')
      },
      { timeout: 5000 },
    )

    const ids = itemIds()
    const movedFieldPath = `items.${ids[2]!}.body`
    await moveLastItemFirst(iframeDoc)

    const editable = await startInlineEditing(
      canvasElement,
      iframeEl,
      movedFieldPath,
    )

    expect(getActiveRichTextEditingStore().getState().fieldPath).toBe(
      movedFieldPath,
    )
    expect(
      editable.closest<HTMLElement>('[data-richtext-field]')?.dataset[
        'richtextField'
      ],
    ).toBe(movedFieldPath)

    const otherEditable = iframeDoc.querySelectorAll(
      '[data-testid="item-1"] [contenteditable="true"], [data-testid="item-2"] [contenteditable="true"]',
    )
    expect(otherEditable.length).toBe(0)

    const boundFragment = getActiveRichTextEditingStore().getState().fragment!
    expect(boundFragment.toString()).toContain('Charlie')
    expect(boundFragment.toString()).not.toContain('Alpha')

    editable.focus()
    await userEvent.type(editable, ' EDITED')

    await waitFor(
      () => expectTexts(boundFragment.toString(), 'Charlie', 'EDITED'),
      { timeout: 5000, interval: 200 },
    )

    const alphaText = fragmentText(`items.${ids[0]}.body`)
    const bravoText = fragmentText(`items.${ids[1]}.body`)
    expect(alphaText).toContain('Alpha')
    expect(alphaText).not.toContain('EDITED')
    expect(bravoText).toContain('Bravo')
    expect(bravoText).not.toContain('EDITED')
  },
})
