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
      <PageRenderer doc={setup.doc} registry={componentRegistry} />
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
        const editors = iframeDoc.querySelectorAll('.ProseMirror')
        if (editors.length < 3) throw new Error('editors not mounted')
        const text = iframeDoc.body.textContent ?? ''
        if (
          !/Alpha/u.test(text) ||
          !/Bravo/u.test(text) ||
          !/Charlie/u.test(text)
        ) {
          throw new Error('seeded text not rendered')
        }
      },
      { timeout: 5000 },
    )

    const ids = itemIds()
    const charlieId = ids[2]
    if (!charlieId) throw new Error('charlie id missing')

    const props = setup.doc.getNodeProps(setup.nodeId) as unknown as {
      toJSON(): { items: unknown[] }
      items: unknown[]
    }
    const json = props.toJSON()
    props.items = [json.items[2]!, json.items[0]!, json.items[1]!]

    await waitFor(
      () => {
        const first = iframeDoc.querySelector('[data-testid="item-0"]')
        if (!first?.textContent?.includes('Charlie')) {
          throw new Error('reorder not reflected in DOM')
        }
      },
      { timeout: 5000 },
    )

    const movedFieldPath = `items.${charlieId}.body`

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

    const boundFragment = getActiveRichTextEditingStore().getState().fragment
    if (!boundFragment) throw new Error('editor not bound to a fragment')
    expect(boundFragment.toString()).toContain('Charlie')
    expect(boundFragment.toString()).not.toContain('Alpha')

    editable.focus()
    await userEvent.type(editable, ' EDITED')

    await waitFor(
      () => {
        const text = boundFragment.toString()
        if (!text.includes('Charlie') || !text.includes('EDITED')) {
          throw new Error(`moved fragment not updated: ${text}`)
        }
      },
      { timeout: 5000, interval: 200 },
    )

    const movedFragmentText = boundFragment.toString()
    expect(movedFragmentText).toContain('Charlie')
    expect(movedFragmentText).toContain('EDITED')

    const alphaText = fragmentText(`items.${ids[0]}.body`)
    const bravoText = fragmentText(`items.${ids[1]}.body`)
    expect(alphaText).toContain('Alpha')
    expect(alphaText).not.toContain('EDITED')
    expect(bravoText).toContain('Bravo')
    expect(bravoText).not.toContain('EDITED')
  },
})
