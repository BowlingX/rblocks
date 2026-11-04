import { mountedEditor } from '@rblocks/core/internal/cms/__tests__/rich-block-document.js'
import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ASSET_METADATA,
  expectAssetMetadataAnswers,
} from '#__fixtures__/asset-metadata-story.js'
import { surfaceStories } from '#__fixtures__/canvas-story.jsx'
import {
  createLinesDocument,
  createQuoteDocument,
  demoRegistry,
} from '#__fixtures__/demo-document.js'
import {
  activatedSingleBlock,
  activateField,
  ADA,
  caretIn,
  caretPublished,
} from '#__fixtures__/richtext-story.js'

import { RichtextSurface } from './richtext-surface.js'

const meta = preview.meta({
  title: 'Surfaces/RichtextSurface',
  parameters: { layout: 'fullscreen' },
})

function fullScreenStories(fieldPath: string) {
  return surfaceStories(createQuoteDocument, 'richtext', ({ doc, ids }) => (
    <RichtextSurface
      doc={doc}
      registry={demoRegistry}
      nodeId={ids.quote}
      fieldPath={fieldPath}
    />
  ))
}

const line = surfaceStories(createLinesDocument, 'richtext', ({ doc, ids }) => (
  <RichtextSurface
    doc={doc}
    registry={demoRegistry}
    nodeId={ids.lines}
    fieldPath="items.1.body"
  />
))

const assetMetadata = surfaceStories(
  createQuoteDocument,
  'richtext',
  ({ doc, ids }) => (
    <RichtextSurface
      doc={doc}
      registry={demoRegistry}
      nodeId={ids.quote}
      fieldPath="body"
      assetMetadataSchema={ASSET_METADATA}
    />
  ),
)

const body = fullScreenStories('body')
const note = fullScreenStories('note')
const author = fullScreenStories('author')

function focused(canvasElement: HTMLElement) {
  return mountedEditor(canvasElement).view.dom.contains(document.activeElement)
}

/** Says hello as the richtext surface and edits the field with the caret at its end; native moves the caret, formats, undoes, grows a caret to its link and blurs it, but cannot activate another field. The tool state tells a caret from a range and says whether the field has the focus. */
export const FullScreen = meta.story({
  beforeEach: body.fresh({ input: 'touch' }),
  render: body.render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = body.current()
    await waitFor(() =>
      expect(peer.last('richtext.activated')).toMatchObject({
        nodeId: ids.quote,
        fieldPath: 'body',
        layout: expect.arrayContaining([
          expect.objectContaining({ kind: 'list' }),
        ]),
        state: { tag: 'paragraph' },
      }),
    )
    expect(peer.last('hello')?.surface).toBe('richtext')
    await waitFor(() => expect(focused(canvasElement)).toBe(true))
    const editor = mountedEditor(canvasElement)
    expect(editor.state.selection.from).toBe(editor.state.doc.content.size - 1)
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
    await waitFor(() => expect(focused(canvasElement)).toBe(false))
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.focused).toBe(false),
    )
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
    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: true,
    })
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')).toEqual({
        nodeId: ids.quote,
        fieldPath: 'body',
      }),
    )
    expect(mountedEditor(canvasElement).isEditable).toBe(false)
    await expect(activateField(peer, ids.quote, 'body')).rejects.toMatchObject({
      code: 'read_only',
    })

    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: false,
    })
    await waitFor(() => expect(peer.all('richtext.activated')).toHaveLength(2))
    await waitFor(() => expect(focused(canvasElement)).toBe(true))

    doc.deleteNode(ids.quote)
    await waitFor(() =>
      expect(peer.all('richtext.deactivated')).toHaveLength(2),
    )
    expect(canvasElement.querySelector('.ProseMirror')).toBeNull()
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
        nodeId: ids.quote,
        fieldPath: 'note',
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

/** Describes and validates the site's own asset metadata for native's image edit dialog, describing it anew once the language changed. */
export const AssetMetadata = meta.story({
  beforeEach: assetMetadata.fresh(),
  render: assetMetadata.renderLocalized,
  play: async () => {
    const { peer } = assetMetadata.current()
    await waitFor(() => expect(peer.last('richtext.activated')).toBeDefined())
    await expectAssetMetadataAnswers(peer)
  },
})
