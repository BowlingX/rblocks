'use client'

import type { ReactNode } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  PageRenderer,
  createPageDocument,
} from '#cms'
import { defineComponent, field, type PropsOf } from '#schema'

import {
  clickInsideIframe,
  selectRangeInIframe,
  startInlineEditing,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'
import { editorRichTextActivation } from './editor-richtext-activation.js'

const LINKED_DOC = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Read the docs',
          marks: [
            {
              type: 'link',
              attrs: { kind: 'external', href: 'https://example.com' },
            },
          ],
        },
        { type: 'text', text: ' and more copy to select.' },
      ],
    },
  ],
}

const linkedSchema = defineComponent({
  type: 'linkedProse',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

type LinkedProps = PropsOf<typeof linkedSchema>

function LinkedProse({ content }: LinkedProps) {
  return <div>{content as ReactNode}</div>
}

const schemaRegistry = { linkedProse: linkedSchema } satisfies SchemaRegistry
const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  linkedProse: { schema: linkedSchema, component: LinkedProse },
}

const FIELD_PATH = 'content'

function createStory(iframeId: string) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  doc.addNode('root', 'linkedProse', { content: LINKED_DOC })
  const undoManager = new Y.UndoManager(new Y.Doc().getMap('undo'))

  return function StoryWrapper() {
    return (
      <CanvasRichtextStoryShell
        doc={doc}
        undoManager={undoManager}
        iframeId={iframeId}
      >
        <PageRenderer
          doc={doc}
          registry={componentRegistry}
          richTextActivation={editorRichTextActivation}
        />
      </CanvasRichtextStoryShell>
    )
  }
}

const meta = preview.meta({
  title: 'Editor/RichText Canvas Menu Focus',
  parameters: { layout: 'fullscreen', a11y: { test: 'todo' } },
})

const inMenu = () => within(document.body)

/**
 * Opens the picker, then the block-type popup over it, and asserts the toolbar
 * and popup stay mounted. The cross-document blur that used to detach them is
 * covered by `usePointerHideExemption`'s spec; this covers the flow.
 */
async function playPickerFlow(
  canvasElement: HTMLElement,
  openPicker: (editable: HTMLElement) => Promise<void> | void,
) {
  const iframeEl = await waitForCanvasIframe(canvasElement)
  const editable = await startInlineEditing(canvasElement, iframeEl, FIELD_PATH)
  await openPicker(editable)

  await waitFor(() => {
    expect(inMenu().queryByRole('radiogroup')).not.toBeNull()
  })

  const user = userEvent.setup()
  await user.click(
    await inMenu().findByRole('combobox', { name: /block type/iu }),
  )
  await user.hover((await inMenu().findAllByRole('option'))[1]!)

  await waitFor(() => {
    expect(inMenu().queryByRole('toolbar')).not.toBeNull()
    expect(inMenu().queryByRole('listbox')).not.toBeNull()
  })
}

/** Clicking a link opens the picker with the editor still focused. */
export const LinkClickPopoverSurvivesOptionHover = meta.story({
  render: createStory('menu-focus-link-click'),
  play: async ({ canvasElement }) => {
    await playPickerFlow(canvasElement, async (editable) => {
      const anchor = await waitFor(() => {
        const found = editable.querySelector<HTMLElement>('a[data-link]')
        if (!found) throw new Error('link mark not rendered')
        return found
      })
      clickInsideIframe(anchor)
    })
  },
})

/** The toolbar button instead, which hands focus to the picker itself. */
export const ToolbarPopoverSurvivesOptionHover = meta.story({
  render: createStory('menu-focus-toolbar'),
  play: async ({ canvasElement }) => {
    await playPickerFlow(canvasElement, async (editable) => {
      const paragraph = editable.querySelector('p')!
      selectRangeInIframe(paragraph.lastChild!, 1, 10)
      await userEvent.click(
        await inMenu().findByRole('button', { name: /^link$/iu }),
      )
    })
  },
})
