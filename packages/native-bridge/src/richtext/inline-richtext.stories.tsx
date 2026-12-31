import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { getYTarget } from '@rblocks/core/internal/yjs/proxy/unwrap.js'
import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import type { NativePeer } from '#__fixtures__/native-peer.js'
import type { Point, Rect } from '#protocol'

import preview from '#.storybook/preview'
import {
  canvasStories,
  clientPointIn,
  selectedRect,
  showFrames,
  worldPointIn,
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
  fieldElement,
  fieldPoint,
  longPress,
  moveMouseInField,
  pastFirstLine,
  pointerAt,
  pressAt,
  readOnlyEnds,
  selectedText,
} from '#__fixtures__/richtext-story.js'

import { LONG_PRESS_MS } from './edit-gestures.js'

const meta = preview.meta({
  title: 'Surfaces/CanvasSurface/Richtext',
  parameters: { layout: 'fullscreen' },
})

const { current, fresh, render } = canvasStories(createQuoteDocument)

const lines = canvasStories(createLinesDocument)

const BOLD = { type: 'mark', mark: 'bold' } as const

function outside({ y, height }: Rect): Point {
  return { x: -60, y: y + height / 2 }
}

function editMask(canvasElement: HTMLElement) {
  return within(canvasElement).getByTestId('edit-mask')
}

/** Takes the points just outside the field on each side, and none in it. */
function expectMaskAround(
  canvasElement: HTMLElement,
  root: HTMLElement,
  { x, y, width, height }: Rect,
) {
  const mask = editMask(canvasElement)
  const takes = (point: Point) => {
    const { x: left, y: top } = clientPointIn(root, point)
    return mask.contains(mask.ownerDocument.elementFromPoint(left, top))
  }
  const middle = { x: x + width / 2, y: y + height / 2 }
  const sides = [
    { ...middle, x: x - 4 },
    { ...middle, x: x + width + 4 },
    { ...middle, y: y - 4 },
    { ...middle, y: y + height + 4 },
  ]
  expect([...sides, middle].map(takes)).toEqual([true, true, true, true, false])
}

async function shownBody(canvasElement: HTMLElement) {
  const { peer, ids } = current()
  await showFrames(peer)
  const root = within(canvasElement).getByTestId('native-canvas')
  return { peer, ids, root, body: fieldPoint(canvasElement, 'page-1', 'body') }
}

/** With touch, the overlay hints only at the field a long press holds; lifting once it is ready edits it with the word there selected. While a field is edited, a long press elsewhere does nothing, as the touches belong to the editor's selection; a tap outside ends editing, and a long press past a line's end edits with the caret there. */
export const TouchEditing = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await showFrames(peer)
    expect(textFields(peer)).toEqual([])
    const root = within(canvasElement).getByTestId('native-canvas')
    const body = fieldPoint(canvasElement, 'page-1', 'body')
    const lift = pressAt(root, body)
    const held = { nodeId: ids.quote, fieldPath: 'body', frameId: 'page-1' }
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { ...held, press: 'holding' },
      ]),
    )
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { ...held, press: 'ready' },
      ]),
    )
    lift()
    await waitFor(() =>
      expect(peer.last('richtext.activated')).toMatchObject({
        field: {
          kind: 'document',
          target: { kind: 'node', nodeId: ids.quote },
          fieldPath: 'body',
        },
        layout: expect.arrayContaining([{ kind: 'tool', tool: 'bold' }]),
      }),
    )
    await waitFor(() =>
      expect(peer.last('overlay')).toMatchObject({
        textFields: [],
        richtext: { ...held, empty: false, focused: true },
      }),
    )
    expect(selectedText(canvasElement, 'page-1')).toBe('Hello')
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(false))
    expectMaskAround(canvasElement, root, peer.last('overlay')!.richtext!.field)

    const heading = pastFirstLine(canvasElement, 'page-1', 'heading')
    const liftElsewhere = pressAt(root, heading)
    await new Promise((resolve) => setTimeout(resolve, LONG_PRESS_MS + 100))
    expect(textFields(peer)).toEqual([])
    liftElsewhere()
    expect(peer.last('overlay')!.richtext).toMatchObject(held)

    await tapOutside(peer, held)
    await longPress(peer, root, heading)
    await waitFor(() =>
      expect(peer.last('overlay')?.richtext).toMatchObject({
        ...held,
        fieldPath: 'heading',
        empty: true,
        focused: true,
      }),
    )
    expect(selectedText(canvasElement, 'page-1')).toBe('')
    await tapOutside(peer, { ...held, fieldPath: 'heading' })
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(true))
    expect(textFields(peer)).toEqual([])
  },
})

function textFields(peer: NativePeer) {
  return peer.last('overlay')?.textFields
}

async function tapOutside(
  peer: NativePeer,
  { nodeId, fieldPath }: { nodeId: string; fieldPath: string },
) {
  const { field } = peer.last('overlay')!.richtext!
  expect(
    await peer.client.request('selection.at', {
      point: outside(field),
      extend: false,
    }),
  ).toEqual({ nodeIds: [] })
  await waitFor(() =>
    expect(peer.last('richtext.deactivated')).toEqual({
      field: { kind: 'document', target: { kind: 'node', nodeId }, fieldPath },
    }),
  )
  await waitFor(() => expect(peer.last('overlay')?.richtext).toBeNull())
}

/** A long press lets its field go without editing it when the finger moves before it is ready, or when native activates a field meanwhile. */
export const TouchPressLetGo = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, root, body } = await shownBody(canvasElement)
    const lift = pressAt(root, body)
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { fieldPath: 'body', press: 'holding' },
      ]),
    )
    pointerAt(root, { x: body.x + 40, y: body.y })('pointermove', {
      pointerType: 'touch',
    })
    await waitFor(() => expect(peer.last('overlay')?.textFields).toEqual([]))
    lift()
    expect(peer.all('richtext.activated')).toEqual([])

    const liftReady = pressAt(root, body)
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { fieldPath: 'body', press: 'ready' },
      ]),
    )
    expect(await activateField(peer, ids.quote, 'heading')).toEqual({
      ran: true,
    })
    liftReady()
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(
      peer.all('richtext.activated').map((m) => m.field.fieldPath),
    ).toEqual(['heading'])
    expect(peer.last('overlay')?.textFields).toEqual([])
  },
})

/** Edits in place only for a native that announced `richtext`: before, a long press holds no field and edits nothing; a configure that announces it turns it on. */
export const AnnouncedRichtext = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: ['canvas'] }),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await showFrames(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    const lift = pressAt(root, fieldPoint(canvasElement, 'page-1', 'body'))
    await new Promise((resolve) => setTimeout(resolve, LONG_PRESS_MS + 100))
    lift()
    await peer.client.request('configure', {
      ...peer.configuration,
      capabilities: ['canvas', 'richtext'],
    })
    await showFrames(peer)
    expect(peer.last('overlay')).toMatchObject({
      textFields: [],
      richtext: null,
    })
    expect(peer.all('richtext.activated')).toEqual([])
    await longPress(peer, root, fieldPoint(canvasElement, 'page-1', 'heading'))
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('heading'),
    )
    expect(peer.all('richtext.activated')).toHaveLength(1)
  },
})

/** A press edits text over a field that takes edits in place, unless a field is edited already or the document is read-only. */
export const EditsText = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, root, body } = await shownBody(canvasElement)
    const point = worldPointIn(root, body)
    const editsText = async () =>
      (await peer.client.request('node.at', { point })).editsText
    expect(await peer.client.request('node.at', { point })).toMatchObject({
      node: { nodeId: ids.quote },
      editsText: true,
    })
    expect(await activateField(peer, ids.quote, 'body')).toEqual({ ran: true })
    await waitFor(() => expect(peer.last('overlay')?.richtext).not.toBeNull())
    expect(await editsText()).toBe(false)
    await peer.client.request('configure', {
      ...peer.configuration,
      readOnly: true,
    })
    await waitFor(() => expect(peer.last('overlay')?.richtext).toBeNull())
    expect(await editsText()).toBe(false)
  },
})

/** With a pointer, the overlay hints the field under it while native has hover on, and after a pause once the pointer moves again; a double click edits a field with the word there selected and moves to another field, and a click outside ends editing. The room sees the pointer also while it moves inside the edited frame. */
export const PointerEditing = meta.story({
  beforeEach: fresh({ input: 'pointer' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, awareness } = current()
    await showFrames(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    const heading = fieldPoint(canvasElement, 'page-1', 'heading')
    pointerAt(root, heading)('pointermove', { pointerType: 'mouse' })
    const hinted = [
      { nodeId: ids.quote, fieldPath: 'heading', frameId: 'page-1' },
    ]
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject(hinted),
    )
    await peer.client.emit('pointer.hover', { enabled: false, inside: true })
    await waitFor(() => expect(peer.last('overlay')?.textFields).toEqual([]))
    await peer.client.emit('pointer.hover', { enabled: true, inside: true })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(peer.last('overlay')?.textFields).toEqual([])
    pointerAt(root, heading)('pointermove', { pointerType: 'mouse' })
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject(hinted),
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
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('body'),
    )
    expect(peer.last('richtext.deactivated')).toEqual({
      field: {
        kind: 'document',
        target: { kind: 'node', nodeId: ids.quote },
        fieldPath: 'heading',
      },
    })
    await waitFor(() =>
      expect(selectedText(canvasElement, 'page-1')).toBe('Hello'),
    )

    await waitFor(() => {
      moveMouseInField(canvasElement, 'page-1', 'body')
      expect(awareness.getLocalState()?.['pointer']).toMatchObject({
        frame: 1024,
        node: ids.quote,
      })
    })

    const { field } = peer.last('overlay')!.richtext!
    pointerAt(root, clientPointIn(root, outside(field)))('pointerdown', {
      pointerType: 'mouse',
      button: 0,
    })
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.field.fieldPath).toBe('body'),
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
    await showFrames(peer)
    expect(await peer.client.request('richtext.selectLink', {})).toEqual({
      rect: null,
    })
    expect(
      await peer.client.request('richtext.command', { command: BOLD }),
    ).toEqual({ ran: false })

    expect(await activateField(peer, ids.quote, 'body')).toEqual({ ran: true })
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('body'),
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
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('heading'),
    )
    expect(peer.last('richtext.deactivated')?.field.fieldPath).toBe('body')

    await peer.client.emit('richtext.deactivate', {})
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.field.fieldPath).toBe(
        'heading',
      ),
    )
    await waitFor(() => expect(editMask(canvasElement).hidden).toBe(true))

    await activateField(peer, ids.quote, 'body')
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('body'),
    )
    await readOnlyEnds(peer, {
      kind: 'document',
      target: { kind: 'node', nodeId: ids.quote },
      fieldPath: 'body',
    })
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
    await showFrames(peer)
    await activateField(peer, ids.quote, 'body')
    await waitFor(() =>
      expect(peer.last('richtext.activated')?.field.fieldPath).toBe('body'),
    )
    const props = getYTarget(doc.getNodeProps(ids.quote)) as Y.Map<unknown>
    props.set('body', new Y.XmlFragment())
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')?.field.fieldPath).toBe('body'),
    )
  },
})

/** Names list item fields by index in a long press's hint, in native's activation and in the session's events; an item the list does not hold cannot be edited. */
export const ListItems = meta.story({
  beforeEach: lines.fresh({ input: 'touch' }),
  render: lines.render,
  play: async ({ canvasElement }) => {
    const { peer, ids, doc } = lines.current()
    await showFrames(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    const item = { nodeId: ids.lines, fieldPath: 'items.1.body' }
    const domPath = fieldDomPath(doc, item.nodeId, item.fieldPath)!
    pressAt(root, fieldPoint(canvasElement, 'page-1', domPath))
    await waitFor(() =>
      expect(peer.last('overlay')?.textFields).toMatchObject([
        { ...item, press: 'holding' },
      ]),
    )
    pointerAt(root, { x: 0, y: 0 })('pointercancel', { pointerType: 'touch' })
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
    await waitFor(() =>
      expect(peer.last('richtext.deactivated')).toEqual({
        field: {
          kind: 'document',
          target: { kind: 'node', nodeId: item.nodeId },
          fieldPath: item.fieldPath,
        },
      }),
    )
  },
})

/** Publishes the native user's caret like the web editor does, shows other users' carets in the page and outlines the field another user edits instead of the whole node. */
export const Presence = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, doc, awareness } = current()
    await showFrames(peer)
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
