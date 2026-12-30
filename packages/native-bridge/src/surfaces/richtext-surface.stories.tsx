import { type ReactNode, Suspense, use, useState } from 'react'

import { mountedEditor } from '@rblocks/core/internal/cms/__tests__/rich-block-document.js'
import { onRightToLeftSite } from '@rblocks/core/internal/frame/__fixtures__/right-to-left-site.js'
import { dispatchDragEvent } from '@rblocks/core/internal/ui/__fixtures__/drag-events.js'
import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { surfaceStories } from '#__fixtures__/canvas-story.jsx'
import {
  createArticleDocument,
  createLinesDocument,
  createQuoteDocument,
  demoDocumentTypes,
} from '#__fixtures__/demo-document.js'
import {
  activatedSingleBlock,
  activatedWithBlocks,
  activateField,
  ADA,
  caretIn,
  caretPublished,
  editorFocused,
  focusedAtEnd,
  readOnlyEnds,
} from '#__fixtures__/richtext-story.js'
import { Configured } from '#bridge'
import { formValue } from '#inspector/target-form.js'

import { RichtextSurface } from './richtext-surface.js'

const meta = preview.meta({
  title: 'Surfaces/RichtextSurface',
  parameters: { layout: 'fullscreen' },
})

function fullScreenStories(fieldPath: string) {
  return surfaceStories(createQuoteDocument, 'richtext', ({ doc, ids }) => (
    <RichtextSurface
      doc={doc}
      field={{ target: { kind: 'node', nodeId: ids.quote }, fieldPath }}
    />
  ))
}

function Loaded({ by, children }: { by: Promise<void>; children: ReactNode }) {
  use(by)
  return children
}

/** Shows `children` as a route does a document that opens at once: React reveals them 300 ms after the fallback, long after it rendered them. */
function OpensAtOnce({ children }: { children: ReactNode }) {
  const [opened] = useState(
    () => new Promise<void>((resolve) => setTimeout(resolve, 20)),
  )
  return (
    <Suspense fallback={null}>
      <Loaded by={opened}>{children}</Loaded>
    </Suspense>
  )
}

const routed = surfaceStories(
  createQuoteDocument,
  'richtext',
  ({ doc, ids }) => (
    <Configured>
      <OpensAtOnce>
        <RichtextSurface
          doc={doc}
          field={{
            target: { kind: 'node', nodeId: ids.quote },
            fieldPath: 'body',
          }}
        />
      </OpensAtOnce>
    </Configured>
  ),
)

const line = surfaceStories(createLinesDocument, 'richtext', ({ doc, ids }) => (
  <RichtextSurface
    doc={doc}
    field={{
      target: { kind: 'node', nodeId: ids.lines },
      fieldPath: 'items.1.body',
    }}
  />
))

function propertyStories(fieldPath: string) {
  return surfaceStories(createArticleDocument, 'richtext', ({ doc }) => (
    <RichtextSurface
      doc={doc}
      documentTypes={demoDocumentTypes}
      field={{ target: { kind: 'document' }, fieldPath }}
    />
  ))
}

const section = propertyStories('sections.1.body')
const teaser = propertyStories('teaser')
const body = fullScreenStories('body')
const note = fullScreenStories('note')
const author = fullScreenStories('author')

/** Says hello as the richtext surface and edits the field with the caret at its end; native moves the caret, formats, undoes, grows a caret to its link and blurs it, but cannot activate another field. The tool state tells a caret from a range and says whether the field has the focus. */
export const FullScreen = meta.story({
  beforeEach: body.fresh({ input: 'touch' }),
  render: body.render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = body.current()
    await activatedWithBlocks(
      peer,
      {
        kind: 'document',
        target: { kind: 'node', nodeId: ids.quote },
        fieldPath: 'body',
      },
      { state: { tag: 'paragraph' } },
    )
    expect(peer.last('hello')?.surface).toBe('richtext')
    expect(
      [
        ...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]'),
      ].at(-1)?.content,
    ).toContain('minimum-scale=1, maximum-scale=1, user-scalable=no')
    await focusedAtEnd(canvasElement)
    const editor = mountedEditor(canvasElement)
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state).toMatchObject({
        empty: true,
        focused: true,
      }),
    )

    expect(await activateField(peer, ids.quote, 'body', 1)).toEqual({
      ran: true,
    })
    await waitFor(() => expect(editor.state.selection.from).toBe(1))
    expect(await activateField(peer, ids.quote, 'heading')).toEqual({
      ran: false,
    })

    expect(
      await peer.client.request('richtext.command', {
        command: { type: 'tag', tag: 'h2' },
      }),
    ).toEqual({ ran: true })
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.tag).toBe('h2'),
    )
    await waitFor(() =>
      expect(peer.last('document.status')?.history.canUndo).toBe(true),
    )
    expect(await peer.client.request('history.undo', {})).toEqual({
      ran: true,
    })
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.tag).toBe('paragraph'),
    )
    editor.commands.setTextSelection({ from: 1, to: 6 })
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state).toMatchObject({
        empty: false,
        focused: true,
      }),
    )

    const { rect } = await peer.client.request('richtext.selectLink', {})
    const box = editor.view.dom.getBoundingClientRect()
    expect(rect?.width).toBeGreaterThan(0)
    expect(rect!.y).toBeGreaterThanOrEqual(box.top)

    await peer.client.emit('richtext.deactivate', {})
    await waitFor(() => expect(editorFocused(canvasElement)).toBe(false))
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.focused).toBe(false),
    )
  },
})

/** Tiptap destroys and replaces an editor that mounts this long after its render. */
export const MountedLate = meta.story({
  beforeEach: routed.fresh(),
  render: routed.render,
  play: async ({ canvasElement }) => {
    const { peer } = routed.current()
    await focusedAtEnd(canvasElement)
    await waitFor(() => {
      expect(peer.last('richtext.activated')).toBeDefined()
      expect(peer.last('richtext.layout')).toBeDefined()
    })
    expect(mountedEditor(canvasElement).view.dom).toBeVisible()
  },
})

/** Publishes the native user's caret like the web editor does and shows other users' carets in the field. */
export const Presence = meta.story({
  beforeEach: body.fresh({ input: 'touch' }),
  render: body.render,
  play: async ({ canvasElement }) => {
    const { ids, doc, awareness } = body.current()
    await caretPublished(awareness)
    awareness.setRemoteState(7, {
      user: ADA,
      cursor: caretIn(doc, ids.quote, 'body'),
    })
    await waitFor(() =>
      expect(
        within(canvasElement.ownerDocument.body).getByText('Ada'),
      ).toBeTruthy(),
    )
  },
})

/** Stops editing while native turns editing off and picks up again once it is back on; ends editing for good once the field goes away. */
export const EditingOff = meta.story({
  beforeEach: body.fresh({ input: 'touch' }),
  render: body.render,
  play: async ({ canvasElement }) => {
    const { peer, ids, doc } = body.current()
    await waitFor(() => expect(peer.all('richtext.activated')).toHaveLength(1))
    await readOnlyEnds(peer, {
      kind: 'document',
      target: { kind: 'node', nodeId: ids.quote },
      fieldPath: 'body',
    })
    expect(mountedEditor(canvasElement).isEditable).toBe(false)
    await expect(activateField(peer, ids.quote, 'body')).rejects.toMatchObject({
      code: 'read_only',
    })

    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: false,
    })
    await waitFor(() => expect(peer.all('richtext.activated')).toHaveLength(2))
    await waitFor(() => expect(editorFocused(canvasElement)).toBe(true))

    doc.deleteNode(ids.quote)
    await waitFor(() =>
      expect(peer.all('richtext.deactivated')).toHaveLength(2),
    )
    expect(canvasElement.querySelector('.ProseMirror')).toBeNull()
  },
})

/** Latin text goes from right to left there too. */
export const RightToLeftSite = meta.story({
  beforeEach: onRightToLeftSite(body.fresh()),
  render: body.render,
  play: async ({ canvasElement }) => {
    await focusedAtEnd(canvasElement)
    const { dom } = mountedEditor(canvasElement).view
    expect(getComputedStyle(dom).direction).toBe('rtl')
  },
})

const PINK = { light: '#ff2d55', dark: '#ff375f' }

/** What the page draws around edited content, such as the place a dragged block lands at, has native's color. */
export const NativeAccent = meta.story({
  globals: { theme: 'light' },
  beforeEach: body.fresh({ accent: PINK }),
  render: body.render,
  play: async ({ canvasElement }) => {
    await focusedAtEnd(canvasElement)
    const { dom } = mountedEditor(canvasElement).view
    dom.style.colorScheme = 'light'
    const { left, bottom } = dom.firstElementChild!.getBoundingClientRect()
    dispatchDragEvent(dom, 'dragOver', new DataTransfer(), {
      x: left + 20,
      y: bottom - 1,
    })
    const cursor = await waitFor(() => {
      const element = document.querySelector('[class*="dropCursor"]')
      expect(element).toBeVisible()
      return element!
    })
    expect(getComputedStyle(cursor).borderBottomColor).toBe('rgb(255, 45, 85)')
  },
})

/** Tells native how far the page scrolled. */
export const Scrolled = meta.story({
  beforeEach: body.fresh(),
  decorators: [
    (Story) => (
      <div style={{ minHeight: '300vh' }}>
        <Story />
      </div>
    ),
  ],
  render: body.render,
  play: async ({ canvasElement }) => {
    const { peer } = body.current()
    await focusedAtEnd(canvasElement)
    const offset = (y: number) =>
      waitFor(() =>
        expect(peer.last('richtext.scrolled')).toEqual({ offset: { x: 0, y } }),
      )
    await offset(0)
    window.scrollTo(0, 120)
    await offset(120)
  },
})

/** Edits a field without content, which the canvas cannot edit in place. */
export const EmptyField = meta.story({
  beforeEach: note.fresh({ input: 'touch' }),
  render: note.render,
  play: async ({ canvasElement }) => {
    const { peer, ids, doc } = note.current()
    await waitFor(() =>
      expect(peer.last('richtext.activated')).toMatchObject({
        field: { target: { nodeId: ids.quote }, fieldPath: 'note' },
      }),
    )
    expect(doc.getRichTextFragment(ids.quote, 'note')?.length).toBe(0)
    mountedEditor(canvasElement).commands.insertContent('Noted')
    await waitFor(() =>
      expect(doc.getRichTextFragment(ids.quote, 'note')?.toString()).toContain(
        'Noted',
      ),
    )
  },
})

/** Shows nothing and activates nothing for a prop that is not richtext. */
export const NotRichtext = meta.story({
  beforeEach: author.fresh({ input: 'touch' }),
  render: author.render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = author.current()
    await waitFor(() => expect(peer.last('document.status')).toBeDefined())
    expect(canvasElement.querySelector('.ProseMirror')).toBeNull()
    expect(await activateField(peer, ids.quote, 'author')).toEqual({
      ran: false,
    })
    expect(peer.all('richtext.activated')).toEqual([])
  },
})

/** Edits the field of a list item named by index, with the tools of its schema, and names it the same way to native. */
export const ListItem = meta.story({
  beforeEach: line.fresh(),
  render: line.render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = line.current()
    const item = { nodeId: ids.lines, fieldPath: 'items.1.body' }
    await activatedSingleBlock(peer, item)
    expect(mountedEditor(canvasElement).getText()).toBe('Bravo')
    expect(await activateField(peer, item.nodeId, item.fieldPath, 1)).toEqual({
      ran: true,
    })
  },
})

/** Edits a richtext field of the document's own properties, follows it as its list is reordered and ends once it goes away. */
export const DocumentProperty = meta.story({
  beforeEach: section.fresh(),
  render: section.render,
  play: async ({ canvasElement }) => {
    const { peer, doc } = section.current()
    const field = {
      target: { kind: 'document' },
      fieldPath: 'sections.1.body',
    } as const
    const named = { kind: 'document', ...field } as const
    await activatedWithBlocks(peer, named)
    await focusedAtEnd(canvasElement)
    const editor = mountedEditor(canvasElement)
    expect(
      await peer.client.request('richtext.activate', {
        field,
        initialSelection: 1,
      }),
    ).toEqual({ ran: true })
    const sections = doc.getMetaFieldsProxy()['sections'] as unknown[]
    sections.reverse()
    editor.commands.insertContent('Oh ')
    expect(formValue({ doc }, { kind: 'document' })).toMatchObject({
      sections: [{ body: { text: 'Oh Bravo' } }, { body: { text: 'Alpha' } }],
    })
    expect(peer.all('richtext.deactivated')).toEqual([])
    sections.shift()
    await waitFor(() =>
      expect(peer.all('richtext.deactivated')).toEqual([{ field: named }]),
    )
    expect(canvasElement.querySelector('.ProseMirror')).toBeNull()
  },
})

/** Starts nothing once editing turns on for a field whose list item went away while the page was read-only. */
export const ItemGoneWhileReadOnly = meta.story({
  beforeEach: section.fresh({ readOnly: true }),
  render: section.render,
  play: async ({ canvasElement }) => {
    const { peer, doc } = section.current()
    await waitFor(() => expect(mountedEditor(canvasElement)).toBeDefined())
    const sections = doc.getMetaFieldsProxy()['sections'] as unknown[]
    sections.pop()
    await waitFor(() =>
      expect(canvasElement.querySelector('.ProseMirror')).toBeNull(),
    )
    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: false,
    })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(sections).toHaveLength(1)
    expect(peer.all('richtext.activated')).toEqual([])
  },
})

/** Starts a property the document holds no text for, which leaves nothing to undo until something is typed. */
export const StartedProperty = meta.story({
  beforeEach: teaser.fresh(),
  render: teaser.render,
  play: async ({ canvasElement }) => {
    const { peer, doc } = teaser.current()
    await waitFor(() =>
      expect(peer.last('richtext.activated')).toMatchObject({
        field: { target: { kind: 'document' }, fieldPath: 'teaser' },
      }),
    )
    expect(doc.undoManager.canUndo()).toBe(false)
    mountedEditor(canvasElement).commands.insertContent('Soon')
    await waitFor(() =>
      expect(formValue({ doc }, { kind: 'document' })).toMatchObject({
        teaser: { text: 'Soon' },
      }),
    )
    expect(await peer.client.request('history.undo', {})).toEqual({ ran: true })
    expect(peer.all('richtext.deactivated')).toEqual([])
  },
})
