import { FRAME_LABEL_SPACE } from '@rblocks/core/internal/editor/overlays/frame-label.js'
import { getRenderedScale } from '@rblocks/core/ui/canvas'
import { expect, spyOn, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  AVATAR_BASE,
  canvasStories,
  centerOf,
  selectedRect,
  withNativeBackdrop,
  zoomOut,
} from '#__fixtures__/canvas-story.jsx'
import {
  createDemoDocument,
  createSymbolDocument,
} from '#__fixtures__/demo-document.js'
import { UNSCALED_CAPABILITIES } from '#__fixtures__/native-peer.js'
import { CAPABILITIES } from '#protocol'

const meta = preview.meta({
  title: 'Surfaces/CanvasSurface',
  parameters: { layout: 'fullscreen' },
  decorators: [withNativeBackdrop],
})

const { current, fresh, render } = canvasStories(createDemoDocument)
const symbols = canvasStories(createSymbolDocument)

/** Lays out the desktop and mobile frames side by side and reports where they are and the size of their viewports, also after native moves one. */
export const FrameLayout = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames).toMatchObject([
        { frameId: 'page-1', role: 'primary', viewport: 'desktop' },
        { frameId: 'page-2', role: 'secondary', viewport: 'mobile' },
      ]),
    )
    const [desktop, mobile] = peer.last('frames.layout')!.frames
    expect(desktop?.rect).toMatchObject({ x: 0, y: 0, width: 1024 })
    expect(mobile?.rect).toMatchObject({ x: 1024 + 120, y: 0, width: 375 })
    const placement = within(canvasElement)
      .getByTestId('native-canvas')
      .querySelector<HTMLElement>('[data-frame-id="page-1"]')!
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames[0]?.rect.height).toBe(
        placement.querySelector('iframe')!.clientHeight,
      ),
    )
    expect(placement.offsetWidth).toBeGreaterThan(1024)
    await peer.client.emit('frames.move', {
      frameId: 'page-2',
      origin: { x: 0, y: 2000 },
    })
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames[1]?.rect).toMatchObject({
        x: 0,
        y: 2000,
      }),
    )
    expect(
      within(canvasElement)
        .getByTestId('native-canvas')
        .querySelector<HTMLElement>('[data-frame-id="page-2"]')?.style.top,
    ).toBe('2000px')
    await expect(
      peer.client.emit('frames.move', {
        frameId: 'page-9',
        origin: { x: 0, y: 0 },
      }),
    ).rejects.toMatchObject({ code: 'not_found' })
  },
})

/** Keeps the content of every frame in the accessibility tree, for VoiceOver and UI tests, while pointer events stay with native. */
export const ReadableFrames = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const iframes = [
      ...within(canvasElement)
        .getByTestId('native-canvas')
        .querySelectorAll('iframe'),
    ]
    expect(
      iframes.map((iframe) => [
        iframe.inert,
        getComputedStyle(iframe).pointerEvents,
      ]),
    ).toEqual([
      [false, 'none'],
      [false, 'none'],
    ])
    await waitFor(() =>
      expect(
        iframes.every((iframe) =>
          iframe.contentDocument?.body.textContent?.trim(),
        ),
      ).toBe(true),
    )
  },
})

/** Applies native's camera to the world, painting nothing behind the frames for native's backdrop to show, moves the measured rects with it, reports the seq it measured with and answers fit, reset and reveal. */
export const Camera = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await waitFor(() => expect(peer.last('overlay')?.cameraSeq).toBeNull())
    await peer.client.emit('camera.set', {
      camera: { x: 100, y: 50, scale: 0.5 },
      seq: 3,
    })
    await waitFor(() =>
      expect(peer.last('overlay')).toMatchObject({
        camera: { x: 100, y: 50, scale: 0.5 },
        cameraSeq: 3,
      }),
    )
    const root = within(canvasElement).getByTestId('native-canvas')
    expect(getComputedStyle(root).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await peer.client.emit('camera.set', {
      camera: { x: 0, y: 0, scale: 1 },
      seq: 2,
    })
    expect(peer.last('overlay')?.cameraSeq).toBe(3)

    await waitFor(() =>
      expect(
        peer.last('frames.layout')?.frames[0]?.rect.height,
      ).toBeGreaterThan(0),
    )
    const { camera: fit } = await peer.client.request('camera.fit', {})
    const { width } = root.getBoundingClientRect()
    expect(fit.scale).toBeCloseTo(Math.min(1, width / 1024))
    expect(fit.x + width / 2 / fit.scale).toBeCloseTo(1024 / 2)
    expect(fit.y * fit.scale).toBeCloseTo(-FRAME_LABEL_SPACE)
    const { camera: reset } = await peer.client.request('camera.reset', {})
    expect(reset.scale).toBe(1)

    await zoomOut(peer, 4)
    const before = await selectedRect(peer, ids.second)
    await peer.client.emit('camera.set', {
      camera: { x: 100, y: -50, scale: 0.3 },
      seq: 5,
    })
    await waitFor(() =>
      expect(peer.last('overlay')?.selection[0]?.rects[0]?.rect).toEqual({
        ...before,
        x: Math.round((before.x - 30) * 100) / 100,
        y: Math.round((before.y + 15) * 100) / 100,
      }),
    )
    await peer.client.emit('camera.set', {
      camera: { x: 5000, y: 5000, scale: 0.3 },
      seq: 6,
    })
    await waitFor(() => expect(peer.last('overlay')?.cameraSeq).toBe(6))
    const { camera: revealed } = await peer.client.request('camera.reveal', {
      nodeId: ids.second,
    })
    expect(revealed?.scale).toBe(0.3)
    expect(revealed?.x).toBeLessThan(5000)
    expect(
      await peer.client.request('camera.reveal', { nodeId: 'nope' }),
    ).toEqual({ camera: null })
  },
})

/** Once native announced `scale`, scales the viewport down as soon as the camera zooms out past it and back up once the camera rests zoomed in, the CSS transform making up for it; cameras, overlays and points stay in web view coordinates. */
export const PageScale = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: [...CAPABILITIES] }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    const viewport = () =>
      [
        ...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]'),
      ].at(-1)?.content
    const root = within(canvasElement).getByTestId('native-canvas')
    const placement = root.querySelector<HTMLElement>(
      '[data-frame-id="page-1"]',
    )!
    await zoomOut(peer)
    await waitFor(() => expect(viewport()).toContain('initial-scale=0.5,'))
    await waitFor(() => expect(getRenderedScale(placement)).toBeCloseTo(0.6))
    expect(peer.last('overlay')?.camera).toEqual({ x: 0, y: 0, scale: 0.3 })

    const banner = await selectedRect(peer, ids.banner)
    expect(banner.width).toBeCloseTo(1024 * 0.3)
    expect(
      await peer.client.request('selection.at', {
        point: centerOf(banner),
        extend: false,
      }),
    ).toEqual({ nodeIds: [ids.banner] })
    const { width } = root.getBoundingClientRect()
    const fitScale = async () =>
      (await peer.client.request('camera.fit', {})).camera.scale
    expect(await fitScale()).toBeCloseTo(Math.min(1, width / 1024))
    const shown = spyOn(window.visualViewport!, 'scale', 'get')
    shown.mockReturnValue(0.5)
    expect(await fitScale()).toBeCloseTo(Math.min(1, (width * 0.5) / 1024))
    shown.mockRestore()

    await peer.client.emit('camera.set', {
      camera: { x: 0, y: 0, scale: 0.05 },
      seq: 2,
    })
    await waitFor(() => expect(viewport()).toContain('initial-scale=0.125,'))
    await peer.client.emit('camera.set', {
      camera: { x: 0, y: 0, scale: 1 },
      seq: 3,
    })
    expect(viewport()).toContain('initial-scale=0.125,')
    await waitFor(() => expect(viewport()).toContain('initial-scale=1,'))
    expect(peer.last('overlay')?.camera).toEqual({ x: 0, y: 0, scale: 1 })
  },
})

/** Selects through native's messages, highlights outline rows and asks native to reveal what a tap selected. */
export const Selection = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids } = current()
    await zoomOut(peer)
    const banner = await selectedRect(peer, ids.banner)
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({
        nodeIds: [ids.banner],
      }),
    )
    expect(
      peer.last('overlay')?.selection[0]?.rects.map(({ frameId }) => frameId),
    ).toEqual(['page-1', 'page-2'])
    expect(peer.last('overlay')?.selection[0]?.label).toBe('Banner')

    const second = await selectedRect(peer, ids.second)
    expect(
      await peer.client.request('selection.at', {
        point: centerOf(banner),
        extend: false,
      }),
    ).toEqual({ nodeIds: [ids.banner] })
    await waitFor(() =>
      expect(peer.last('outline.reveal')).toEqual({ nodeId: ids.banner }),
    )
    expect(
      await peer.client.request('selection.at', {
        point: centerOf(second),
        extend: true,
      }),
    ).toEqual({ nodeIds: [ids.banner, ids.second] })
    expect(
      await peer.client.request('selection.at', {
        point: { x: banner.x - 20, y: banner.y - 20 },
        extend: false,
      }),
    ).toEqual({ nodeIds: [] })

    await peer.client.emit('selection.hover', { nodeId: ids.first })
    await waitFor(() =>
      expect(peer.last('overlay')?.hover).toMatchObject({
        nodeId: ids.first,
        label: 'First card',
      }),
    )
    await peer.client.emit('selection.hover', { nodeId: null })
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())

    await peer.client.emit('selection.set', { nodeIds: [ids.first, ids.slot] })
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [ids.first] }),
    )
    current().doc.deleteNode(ids.first)
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [] }),
    )
  },
})

/** A tap on a symbol's content selects its ref, also in a document whose id is not its ydoc's guid. */
export const SymbolSelection = meta.story({
  beforeEach: symbols.fresh({ input: 'touch' }),
  render: symbols.render,
  play: async () => {
    const { peer, ids } = symbols.current()
    await zoomOut(peer)
    const symbolRef = await selectedRect(peer, ids.symbolRef)
    await peer.client.emit('selection.set', { nodeIds: [] })
    expect(
      await peer.client.request('selection.at', {
        point: centerOf(symbolRef),
        extend: false,
      }),
    ).toEqual({ nodeIds: [ids.symbolRef] })
  },
})

/** With pointer input the page hovers and selects the node under the pointer, until native pauses hover. */
export const PointerInput = meta.story({
  beforeEach: fresh({ input: 'pointer' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await zoomOut(peer)
    const point = centerOf(await selectedRect(peer, ids.first))
    await peer.client.emit('selection.set', { nodeIds: [] })
    const root = within(canvasElement).getByTestId('native-canvas')
    const pointer = (type: string, init: PointerEventInit = {}) =>
      root.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: point.x,
          clientY: point.y,
          ...init,
        }),
      )
    pointer('pointermove')
    await waitFor(() =>
      expect(peer.last('overlay')?.hover?.nodeId).toBe(ids.first),
    )
    await peer.client.emit('pointer.hover', { enabled: false })
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())
    await peer.client.emit('pointer.hover', { enabled: true })
    await waitFor(() =>
      expect(peer.last('overlay')?.hover?.nodeId).toBe(ids.first),
    )
    pointer('pointerdown', { button: 2 })
    pointer('pointerdown', { button: 0 })
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [ids.first] }),
    )
    pointer('pointerdown', { button: 0, shiftKey: true })
    await waitFor(() =>
      expect(peer.last('selection.changed')).toEqual({ nodeIds: [] }),
    )
    pointer('pointerleave')
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())
  },
})

const AVATAR = '0b4f5c4e-7f3a-4d55-9a57-3c4b0c2d1e6f'

/** Lists the other users in the room and marks what they edit as the web editor does: one marker per claimed node, shared by everyone who claims it, an agent's edits as the agent's and a claim inside a narrower one of the same actor dropped; selecting claims nothing. */
export const Presence = meta.story({
  beforeEach: fresh(),
  render,
  play: async () => {
    const { peer, ids, awareness } = current()
    await zoomOut(peer)
    await waitFor(() =>
      expect(peer.last('presence.users')).toEqual({ users: [] }),
    )
    awareness.setRemoteState(7, {
      user: { name: 'Ada', color: '#aa3355', avatar: AVATAR },
      editing: {
        doc: 'root',
        targets: [
          { node: ids.banner },
          { node: ids.section },
          { node: ids.first },
          { node: ids.second, path: 'title', via: 'Claude' },
        ],
      },
    })
    awareness.setRemoteState(8, {
      user: { name: 'Grace', color: '#3355aa' },
      editing: { doc: 'root', targets: [{ node: ids.banner }] },
    })
    const ada = {
      clientId: 7,
      name: 'Ada',
      color: '#aa3355',
      avatarUrl: `${window.location.origin}${AVATAR_BASE}${AVATAR}`,
    }
    await waitFor(() =>
      expect(peer.last('presence.users')?.users[0]).toEqual({
        ...ada,
        editing: [
          { nodeId: ids.banner, fieldPath: null },
          { nodeId: ids.section, fieldPath: null },
          { nodeId: ids.first, fieldPath: null },
          {
            nodeId: ids.second,
            fieldPath: 'title',
            kind: 'agent',
            via: 'Claude',
          },
        ],
      }),
    )
    const person = { name: 'Ada', color: '#aa3355' }
    await waitFor(() => expect(peer.last('overlay')?.remote).toHaveLength(3))
    expect(peer.last('overlay')?.remote).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          nodeId: ids.banner,
          label: 'Banner',
          fieldPath: null,
          user: person,
          parallel: true,
        }),
        expect.objectContaining({
          nodeId: ids.first,
          fieldPath: null,
          user: person,
          parallel: false,
        }),
        expect.objectContaining({
          nodeId: ids.second,
          label: 'Second card',
          fieldPath: 'title',
          user: { ...person, kind: 'agent', via: 'Claude' },
        }),
      ]),
    )

    await selectedRect(peer, ids.first)
    expect(awareness.getLocalState()?.['editing']).toBeUndefined()

    awareness.setRemoteState(7, null)
    awareness.setRemoteState(8, null)
    await waitFor(() =>
      expect(peer.last('presence.users')).toEqual({ users: [] }),
    )
    await waitFor(() => expect(peer.last('overlay')?.remote).toEqual([]))
  },
})

/** Streams presence and the outline only to a native that announced them: before, it reports no users, marks nothing others edit, sends no outline and asks for no reveal; a configure that announces them turns them on. */
export const AnnouncedCapabilities = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: ['canvas'] }),
  render,
  play: async () => {
    const { peer, ids, awareness } = current()
    awareness.setRemoteState(7, {
      user: { name: 'Ada', color: '#aa3355' },
      editing: { doc: 'root', targets: [{ node: ids.banner }] },
    })
    await zoomOut(peer)
    const point = centerOf(await selectedRect(peer, ids.banner))
    const pick = () =>
      peer.client.request('selection.at', { point, extend: false })
    await pick()
    await zoomOut(peer, 2)
    expect(peer.last('overlay')?.remote).toEqual([])
    expect(
      (
        [
          'presence.users',
          'outline.snapshot',
          'outline.icons',
          'outline.reveal',
        ] as const
      ).flatMap((type) => peer.all(type)),
    ).toEqual([])

    await peer.client.request('configure', {
      ...peer.configuration,
      capabilities: UNSCALED_CAPABILITIES,
    })
    await waitFor(() =>
      expect(peer.last('presence.users')?.users).toMatchObject([
        { name: 'Ada' },
      ]),
    )
    await waitFor(() => expect(peer.last('overlay')?.remote).toHaveLength(1))
    await waitFor(() =>
      expect(peer.last('outline.snapshot')?.rows.length).toBeGreaterThan(0),
    )
    await pick()
    await waitFor(() =>
      expect(peer.all('outline.reveal')).toEqual([{ nodeId: ids.banner }]),
    )
  },
})
