import { getYTarget } from '@rblocks/core/internal/yjs/proxy/unwrap.js'
import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { Point, Rect } from '#protocol'

import preview from '#.storybook/preview'
import {
  canvasStories,
  selectedRect,
  zoomOut,
} from '#__fixtures__/canvas-story.jsx'
import {
  createLinesDocument,
  createQuoteDocument,
} from '#__fixtures__/demo-document.js'
import {
  activatedSingleBlock,
  activateField,
  ADA,
  caretIn,
  caretPublished,
  doubleClick,
  doubleTap,
  fieldElement,
  fieldPoint,
  pointerAt,
  selectedText,
} from '#__fixtures__/richtext-story.js'

const meta = preview.meta({
  title: 'Surfaces/CanvasSurface/Richtext',
  parameters: { layout: 'fullscreen' },
})

const { current, fresh, render } = canvasStories(createQuoteDocument)

const lines = canvasStories(createLinesDocument)

const BOLD = { type: 'mark', mark: 'bold' } as const

function outside({ x, y, width, height }: Rect): Point {
  return { x: x + width / 2, y: y + height + 100 }
}

function editMask(canvasElement: HTMLElement) {
  return within(canvasElement).getByTestId('edit-mask')
}

/** With touch, a double tap edits the field under it in place with the word there selected; the overlay shows the field and its selection, the mask takes touches outside and a tap there ends editing. */
export const TouchEditing = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await zoomOut(peer)
    await waitFor(() =>
      expect(
        peer
          .last('overlay')
          ?.textFields.map(({ fieldPath, frameId }) => [frameId, fieldPath]),
      ).toEqual([
        ['page-1', 'heading'],
        ['page-1', 'body'],
        ['page-2', 'heading'],
        ['page-2', 'body'],
      ]),
    )
    const root = within(canvasElement).getByTestId('native-canvas')
    doubleTap(root, fieldPoint(canvasElement, 'page-1', 'body'))
    await waitFor(() =>
      expect(peer.last('richtext.activated')).toMatchObject({
        nodeId: ids.quote,
        fieldPath: 'body',
        layout: expect.arrayContaining([{ kind: 'tool', tool: 'bold' }]),
        state: { tools: { bold: { active: false, enabled: true } } },
      }),
    )
    await waitFor(() =>
      expect(selectedText(canvasElement, 'page-1')).toBe('Hello'),
    )
    await waitFor(() =>
      expect(peer.last('overlay')).toMatchObject({
        textFields: [],
        richtext: {
          nodeId: ids.quote,
          fieldPath: 'body',
          frameId: 'page-1',
          empty: false,
          focused: true,
        },
      }),
    )
    const edited = peer.last('overlay')!.richtext!
    expect(edited.selection.width).toBeGreaterThan(0)
    expect(edited.selection.width).toBeLessThan(edited.field.width)
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(false))

    expect(
      await peer.client.request('richtext.command', { command: BOLD }),
    ).toEqual({ ran: true })
    await waitFor(() =>
      expect(peer.last('richtext.state')?.state.tools.bold?.active).toBe(true),
    )
    expect(
      fieldElement(canvasElement, 'page-1', 'body').querySelector('strong')
        ?.textContent,
    ).toBe('Hello')

    expect(
      await peer.client.request('selection.at', {
        point: outside(edited.field),
        extend: false,
      }),
    ).toEqual({ nodeIds: [] })
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')).toEqual({
        nodeId: ids.quote,
        fieldPath: 'body',
      }),
    )
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(true))
    await waitFor(() => expect(peer.last('overlay')?.richtext).toBeNull())
    expect(peer.last('overlay')?.textFields).toHaveLength(4)
  },
})

/** Edits in place only for a native that announced `richtext`: before, the overlay hints at no field and a double tap edits nothing; a configure that announces it turns both on. */
export const AnnouncedRichtext = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: ['canvas'] }),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await zoomOut(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    doubleTap(root, fieldPoint(canvasElement, 'page-1', 'body'))
    await zoomOut(peer, 2)
    expect(peer.last('overlay')).toMatchObject({
      textFields: [],
      richtext: null,
    })
    await peer.client.request('configure', {
      ...peer.configuration,
      capabilities: ['canvas', 'richtext'],
    })
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toHaveLength(4),
    )
    doubleTap(root, fieldPoint(canvasElement, 'page-1', 'heading'))
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('heading'),
    )
    expect(peer.all('richtext.activated')).toHaveLength(1)
  },
})

/** With a pointer, the overlay hints the field under it, a double click edits a field with the word there selected and moves to another field, and a click outside ends editing. */
export const PointerEditing = meta.story({
  beforeEach: fresh({ input: 'pointer' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await zoomOut(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    const heading = fieldPoint(canvasElement, 'page-1', 'heading')
    pointerAt(root, heading)('pointermove', { pointerType: 'mouse' })
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { nodeId: ids.quote, fieldPath: 'heading', frameId: 'page-1' },
      ]),
    )
    pointerAt(root, heading)('pointerleave', { pointerType: 'mouse' })
    await waitFor(() => expect(peer.last('overlay')?.textFields).toEqual([]))

    doubleClick(root, heading)
    await activatedSingleBlock(peer, {
      nodeId: ids.quote,
      fieldPath: 'heading',
    })
    await waitFor(() =>
      expect(selectedText(canvasElement, 'page-1')).toBe('Quoted'),
    )

    doubleClick(root, fieldPoint(canvasElement, 'page-1', 'body'))
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('body'),
    )
    expect(peer.last('richtext.deactivated')).toEqual({
      nodeId: ids.quote,
      fieldPath: 'heading',
    })
    await waitFor(() =>
      expect(selectedText(canvasElement, 'page-1')).toBe('Hello'),
    )

    const { field } = peer.last('overlay')!.richtext!
    pointerAt(root, outside(field))('pointerdown', {
      pointerType: 'mouse',
      button: 0,
    })
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.fieldPath).toBe('body'),
    )
    await waitFor(() => expect(peer.last('overlay')?.richtext).toBeNull())
  },
})

/** Native starts and ends editing, formats the active field and grows a caret to its link; an empty field or a missing node cannot be edited in place, nor any field while editing is off. */
export const NativeActivation = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await zoomOut(peer)
    expect(await peer.client.request('richtext.selectLink', {})).toEqual({
      rect: null,
    })
    expect(
      await peer.client.request('richtext.command', { command: BOLD }),
    ).toEqual({ ran: false })

    expect(await activateField(peer, ids.quote, 'body')).toEqual({ ran: true })
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('body'),
    )
    await waitFor(() => expect(peer.last('overlay')?.richtext).not.toBeNull())
    const { field } = peer.last('overlay')!.richtext!
    const { rect } = await peer.client.request('richtext.selectLink', {})
    expect(rect?.width).toBeGreaterThan(0)
    expect(rect!.y).toBeGreaterThan(field.y)

    const refused = [
      { nodeId: ids.quote, fieldPath: 'note' },
      { nodeId: 'missing', fieldPath: 'body' },
      { nodeId: ids.quote, fieldPath: 'author' },
    ].map((ref) => activateField(peer, ref.nodeId, ref.fieldPath))
    expect(await Promise.all(refused)).toEqual([
      { ran: false },
      { ran: false },
      { ran: false },
    ])

    expect(await activateField(peer, ids.quote, 'heading', 1)).toEqual({
      ran: true,
    })
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('heading'),
    )
    expect(peer.last('richtext.deactivated')?.fieldPath).toBe('body')

    await peer.client.emit('richtext.deactivate', {})
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.fieldPath).toBe('heading'),
    )
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(true))

    await activateField(peer, ids.quote, 'body')
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('body'),
    )
    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: true,
    })
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.fieldPath).toBe('body'),
    )
    await expect(activateField(peer, ids.quote, 'body')).rejects.toMatchObject({
      code: 'read_only',
    })
  },
})

/** Ends editing once another fragment takes the edited field's place, e.g. from another user, as the web editor does. */
export const ReplacedField = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids, doc } = current()
    await zoomOut(peer)
    await activateField(peer, ids.quote, 'body')
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.fieldPath).toBe('body'),
    )
    const props = getYTarget(doc.getNodeProps(ids.quote)) as Y.Map<unknown>
    props.set('body', new Y.XmlFragment())
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.fieldPath).toBe('body'),
    )
  },
})

/** Names the fields of list items by index both ways: in the overlay's hints, when native activates one, and in the session's events; an item the list does not hold cannot be edited. */
export const ListItems = meta.story({
  beforeEach: lines.fresh({ input: 'touch' }),
  render: lines.render,
  play: async () => {
    const { peer, ids } = lines.current()
    await zoomOut(peer)
    await waitFor(() =>
      expect(
        peer.last('overlay')?.textFields.map(({ fieldPath }) => fieldPath),
      ).toEqual([
        'items.0.body',
        'items.1.body',
        'items.0.body',
        'items.1.body',
      ]),
    )
    const item = { nodeId: ids.lines, fieldPath: 'items.1.body' }
    expect(await activateField(peer, item.nodeId, item.fieldPath)).toEqual({
      ran: true,
    })
    await activatedSingleBlock(peer, item)
    await waitFor(() =>
      expect(peer.last('overlay')?.richtext).toMatchObject(item),
    )
    expect(await activateField(peer, ids.lines, 'items.5.body')).toEqual({
      ran: false,
    })
    await peer.client.emit('richtext.deactivate', {})
    await waitFor(() => expect(peer.last('richtext.deactivated')).toEqual(item))
  },
})

/** Publishes the native user's caret like the web editor does, shows other users' carets in the page and outlines the field another user edits instead of the whole node. */
export const Presence = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, doc, awareness } = current()
    await zoomOut(peer)
    await activateField(peer, ids.quote, 'body')
    await caretPublished(awareness)
    awareness.setRemoteState(7, {
      user: ADA,
      cursor: caretIn(doc, ids.quote, 'body'),
      editing: { doc: 'root', targets: [{ node: ids.quote, path: 'body' }] },
    })
    await waitFor(() =>
      expect(
        within(
          fieldElement(canvasElement, 'page-1', 'body').ownerDocument.body,
        ).getByText('Ada'),
      ).toBeTruthy(),
    )

    const node = await selectedRect(peer, ids.quote)
    await waitFor(() =>
      expect(peer.last('overlay')?.remote).toMatchObject([
        { user: { name: 'Ada' }, nodeId: ids.quote, fieldPath: 'body' },
      ]),
    )
    const [target] = peer.last('overlay')!.remote
    const field = target!.rects.find(({ frameId }) => frameId === 'page-1')!
    expect(field.rect.height).toBeLessThan(node.height)
    expect(field.rect.y).toBeGreaterThan(node.y)
  },
})
