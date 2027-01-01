import { FRAME_LABEL_SPACE } from '@rblocks/core/internal/editor/overlays/frame-label.js'
import { MIN_VISIBLE_MS } from '@rblocks/core/internal/editor/presence/remote-editing/use-held-editing-targets.js'
import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { onRightToLeftSite } from '@rblocks/core/internal/frame/__fixtures__/right-to-left-site.js'
import { nextFrame } from '@rblocks/core/internal/ui/__fixtures__/pointer-events.js'
import { expect, waitFor, within } from 'storybook/test'

import type { NativePeer } from '#__fixtures__/native-peer.js'
import type { InsertContent, Point, Rect } from '#protocol'

import preview from '#.storybook/preview'
import {
  AVATAR_BASE,
  canvasStories,
  centerOf,
  clientPointIn,
  selectedRect,
  selectedRects,
  showFrames,
  withNativeBackdrop,
} from '#__fixtures__/canvas-story.jsx'
import {
  createDemoDocument,
  createPanelDocument,
  createSymbolDocument,
} from '#__fixtures__/demo-document.js'
import { doubleClick, pointerAt } from '#__fixtures__/richtext-story.js'
import { WORLD } from '#canvas'
import { CAPABILITIES } from '#protocol'

const meta = preview.meta({
  title: 'Surfaces/CanvasSurface',
  parameters: { layout: 'fullscreen' },
  decorators: [withNativeBackdrop],
})

const { current, fresh, render, renderLocalized } =
  canvasStories(createDemoDocument)
const symbols = canvasStories(createSymbolDocument)
const panels = canvasStories(createPanelDocument)

/** The border of a canvas frame, which its page starts inside of. */
const BORDER = 1

const SCROLLING = CAPABILITIES.filter((capability) => capability !== 'camera')

/** Lays out the desktop and mobile frames side by side and reports where they are, the size of their viewports and when they show the document, also after native moves one. */
export const FrameLayout = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames).toMatchObject([
        {
          frameId: 'page-1',
          role: 'primary',
          viewport: 'desktop',
          ready: true,
        },
        {
          frameId: 'page-2',
          role: 'secondary',
          viewport: 'mobile',
          ready: true,
        },
      ]),
    )
    const readiness = peer
      .all('frames.layout')
      .map(({ frames }) => frames.map(({ ready }) => ready))
    expect(readiness[0]).toEqual([false, false])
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

function revealDuration(iframe: HTMLIFrameElement) {
  const revealed = iframe.closest('[data-ready]')!
  return getComputedStyle(revealed).transitionDuration
}

/** The frames run that way whatever the app's language, and lie side by side from the left. */
export const RightToLeftSite = meta.story({
  beforeEach: onRightToLeftSite(fresh({ locale: 'en' })),
  render: renderLocalized,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await showFrames(peer)
    await waitFor(() => expect(document.documentElement.dir).toBe('ltr'))
    for (const { contentDocument } of canvasFrames(canvasElement)) {
      expect(getComputedStyle(contentDocument!.body).direction).toBe('rtl')
    }
    const [desktop, mobile] = peer.last('frames.layout')!.frames
    expect(desktop!.rect.x).toBeLessThan(mobile!.rect.x)
  },
})

/** Renders the frames native configures: one that comes fades in at its place, one that changes its width takes the ones right of it along, and every other frame keeps its page. */
export const ConfiguredFrames = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await showFrames(peer)
    const layout = () =>
      peer
        .last('frames.layout')
        ?.frames.map(({ frameId, viewport, rect: { x, width } }) => [
          frameId,
          viewport,
          x,
          width,
        ])
    const configure = (frames: [string, number][]) =>
      peer.client.request('configure', {
        ...peer.configuration,
        frames: frames.map(([frameId, width]) => ({ frameId, width })),
      })
    const [desktop, mobile] = canvasFrames(canvasElement)
    const pages = [desktop!.contentDocument, mobile!.contentDocument]
    const keptPages = () =>
      expect([desktop!.contentDocument, mobile!.contentDocument]).toEqual(pages)

    await configure([
      ['page-1', 1024],
      ['page-3', 768],
      ['page-2', 375],
    ])
    await waitFor(() =>
      expect(layout()).toEqual([
        ['page-1', 'desktop', 0, 1024],
        ['page-3', 'tablet', 1144, 768],
        ['page-2', 'mobile', 2032, 375],
      ]),
    )
    const tablet = canvasFrames(canvasElement).find(
      ({ clientWidth }) => clientWidth === 768,
    )!
    await waitFor(() =>
      expect(
        tablet.contentDocument?.querySelector('[data-node-id]'),
      ).toBeTruthy(),
    )
    keptPages()
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames[1]?.ready).toBe(true),
    )
    expect([tablet, desktop!].map(revealDuration)).toEqual(['0.2s', '0s'])

    await configure([
      ['page-1', 1440],
      ['page-3', 700],
      ['page-2', 375],
    ])
    await waitFor(() =>
      expect(layout()).toEqual([
        ['page-1', 'desktop', 0, 1440],
        ['page-3', 'mobile', 1560, 700],
        ['page-2', 'mobile', 2380, 375],
      ]),
    )

    await configure([['page-2', 375]])
    await waitFor(() =>
      expect(layout()).toEqual([['page-2', 'mobile', 0, 375]]),
    )
    expect(peer.last('frames.layout')?.frames[0]?.role).toBe('primary')
    expect(mobile!.contentDocument).toBe(pages[1])

    await configure([
      ['page-2', 375],
      ['page-1', 320],
    ])
    await waitFor(() => expect(layout()).toHaveLength(2))
    await configure([
      ['page-1', 1024],
      ['page-2', 375],
    ])
    await waitFor(() =>
      expect(peer.last('frames.layout')?.frames[0]).toMatchObject({
        frameId: 'page-1',
        role: 'primary',
        viewport: 'desktop',
      }),
    )
    expect(mobile!.contentDocument).toBe(pages[1])
  },
})

/** Gives a frame native drags by its layer a layer of its own, with a marker first in it that names its newest origin, until a move puts it down; its document stays. */
export const LiftedFrame = meta.story({
  beforeEach: fresh({ capabilities: SCROLLING }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await showFrames(peer)
    await selectedRect(peer, ids.first)
    const canvas = within(canvasElement)
    const iframe = canvasFrames(canvasElement)[1]!
    const placement = iframe.closest<HTMLElement>('[data-frame-id]')!
    const page = iframe.contentDocument
    const lift = async (generation: number, y: number) => {
      const origin = { x: 1200, y }
      await peer.client.emit('frames.move', {
        frameId: 'page-2',
        origin,
        generation,
      })
      const marker = await canvas.findByTestId('native-canvas-lift')
      await waitFor(() =>
        expect(marker.style.transform).toBe(`translateX(${generation}px)`),
      )
      expect(placement.firstElementChild).toBe(marker)
      expect(placement.style.top).toBe(`${y}px`)
      expect(getComputedStyle(placement).willChange).toBe('transform')
      await waitFor(() =>
        expect(peer.last('frames.layout')?.frames[1]?.rect).toMatchObject(
          origin,
        ),
      )
    }
    await lift(1, 40)
    await lift(2, 90)
    // Native places the marks in the layout reported before them.
    const reports = () =>
      peer
        .sent()
        .map(({ type }) => type)
        .filter((type) => type === 'frames.layout' || type === 'overlay')
    await waitFor(() =>
      expect(reports().slice(-4)).toEqual([
        'frames.layout',
        'overlay',
        'frames.layout',
        'overlay',
      ]),
    )
    await peer.client.emit('frames.move', {
      frameId: 'page-2',
      origin: { x: 1200, y: 90 },
    })
    await waitFor(() =>
      expect(canvas.queryByTestId('native-canvas-lift')).toBeNull(),
    )
    expect(getComputedStyle(placement).willChange).toBe('auto')
    expect(placement.style.top).toBe('90px')
    expect(canvasFrames(canvasElement)[1]).toBe(iframe)
    expect(iframe.contentDocument).toBe(page)
  },
})

/** Lays a frame out at each width native drags it to and moves the ones right of it along; the frame keeps its document and its viewport. */
export const ResizedFrame = meta.story({
  beforeEach: fresh({ capabilities: SCROLLING }),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await showFrames(peer)
    const canvas = within(canvasElement)
    const iframe = canvasFrames(canvasElement)[0]!
    const page = iframe.contentDocument
    const layout = () =>
      peer
        .last('frames.layout')
        ?.frames.map(({ viewport, rect: { x, width } }) => [viewport, x, width])
    const resize = (width: number, generation?: number) =>
      peer.client.emit('frames.resize', {
        frameId: 'page-1',
        width,
        generation,
      })
    await resize(700, 1)
    await waitFor(() =>
      expect(layout()).toEqual([
        ['desktop', 0, 700],
        ['mobile', 820, 375],
      ]),
    )
    expect(canvas.getByTestId('native-canvas-lift').style.transform).toBe(
      'translateX(1px)',
    )
    await resize(1024)
    await waitFor(() =>
      expect(layout()).toEqual([
        ['desktop', 0, 1024],
        ['mobile', 1144, 375],
      ]),
    )
    expect(canvas.queryByTestId('native-canvas-lift')).toBeNull()
    expect(iframe.contentDocument).toBe(page)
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

/** Lays the frames out in a world the page scrolls, whose size content past its edge leaves alone, painting nothing behind them for native's backdrop to show; measures in world coordinates, which scrolling leaves alone, and answers fit, reset and reveal for native's web view and camera, revealing in the primary frame. */
export const World = meta.story({
  beforeEach: fresh({ capabilities: SCROLLING }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await waitFor(() =>
      expect(peer.last('frames.layout')?.world).toEqual(WORLD),
    )
    const root = within(canvasElement).getByTestId('native-canvas')
    expect(getComputedStyle(root).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(root.offsetWidth).toBe(WORLD.width)
    const past = document.createElement('div')
    past.style.cssText = `position: absolute; width: 1px; height: ${WORLD.height * 2}px`
    root.append(past)
    expect(document.documentElement.scrollHeight).toBe(WORLD.height)
    past.remove()

    await showFrames(peer)
    const before = await selectedRect(peer, ids.second)
    window.scrollBy({ left: 116, top: 66 })
    await selectedRect(peer, ids.first)
    expect(await selectedRect(peer, ids.second)).toEqual(before)

    const view = { width: 800, height: 600 }
    const fit = (await peer.client.request('camera.fit', { view })).camera!
    expect(fit.scale).toBeCloseTo(800 / 1024)
    expect(fit.x + 800 / 2 / fit.scale).toBeCloseTo(1024 / 2)
    expect(fit.y * fit.scale).toBeCloseTo(-FRAME_LABEL_SPACE)

    const far = { x: 5000, y: 5000, scale: 0.3 }
    const { camera: revealed } = await peer.client.request('camera.reveal', {
      nodeId: ids.second,
      camera: far,
      view,
    })
    expect(revealed?.scale).toBe(0.3)
    expect(revealed?.x).toBeLessThan(5000)
    const rects = peer
      .last('overlay')!
      .selection.find((selected) => selected.nodeId === ids.second)!.rects
    const [desktop, mobile] = ['page-1', 'page-2'].map(
      (frameId) => rects.find((rect) => rect.frameId === frameId)!.rect,
    )
    const onMobile = { x: mobile!.x - 100, y: mobile!.y - 100, scale: 1 }
    const { camera: primary } = await peer.client.request('camera.reveal', {
      nodeId: ids.second,
      camera: onMobile,
      view,
    })
    const shown = { x: desktop!.x - primary!.x, y: desktop!.y - primary!.y }
    expect(shown.x).toBeGreaterThanOrEqual(0)
    expect(shown.x).toBeLessThan(view.width)
    expect(shown.y).toBeGreaterThanOrEqual(0)
    expect(shown.y).toBeLessThan(view.height)
    expect(
      await peer.client.request('camera.reveal', {
        nodeId: 'nope',
        camera: far,
        view,
      }),
    ).toEqual({ camera: null })
  },
})

/** Fills the web view once native announced `camera`, wherever its document scrolls to, and transforms the world to the camera native shows, which its marker then names; gives the frames layers of their own except for a sharp camera; measures in world coordinates, which the camera leaves alone, and picks the node under a world point at any zoom. */
export const Camera = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    const root = within(canvasElement).getByTestId('native-canvas')
    await waitFor(() => expect(root.dataset['viewport']).toBe('camera'))
    expect(root.getBoundingClientRect()).toMatchObject({
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    })
    const tall = document.createElement('div')
    tall.style.height = '300vh'
    document.body.append(tall)
    window.scrollTo(0, 120)
    expect(window.scrollY).toBe(120)
    expect(root.getBoundingClientRect().top).toBe(0)
    tall.remove()
    await showFrames(peer)
    const before = await selectedRect(peer, ids.second)
    const center = centerOf(before)
    const scale = 2
    const camera = {
      x: center.x - window.innerWidth / 2 / scale,
      y: center.y - window.innerHeight / 2 / scale,
      scale,
    }
    const marker = within(canvasElement).getByTestId('native-canvas-marker')
    const layerHints = () =>
      canvasFrames(canvasElement).map(
        (frame) => getComputedStyle(frame).willChange,
      )
    expect(marker.style.transform).toBe('translateX(1px)')
    expect(layerHints()).toEqual(['opacity', 'opacity'])
    await peer.client.emit('camera.show', {
      camera,
      generation: 2,
      sharp: true,
    })
    await waitFor(() => expect(marker.style.transform).toBe('translateX(2px)'))
    expect(layerHints()).toEqual(['auto', 'auto'])
    const shown = clientPointIn(root, center)
    expect(shown.x).toBeCloseTo(window.innerWidth / 2)
    expect(shown.y).toBeCloseTo(window.innerHeight / 2)
    await selectedRect(peer, ids.first)
    expect(await selectedRect(peer, ids.second)).toEqual(before)
    expect(
      await peer.client.request('selection.at', {
        point: center,
        extend: false,
      }),
    ).toEqual({ nodeIds: [ids.second] })
  },
})

/** Frames leave out their backdrop filters while native says so, also ones that come later. */
export const BackdropFilters = meta.story({
  beforeEach: fresh(),
  render,
  play: async ({ canvasElement }) => {
    const { peer } = current()
    await showFrames(peer)
    const show = (generation: number, backdropFilters?: boolean) =>
      peer.client.emit('camera.show', {
        camera: { x: 0, y: 0, scale: 0.2 },
        generation,
        sharp: false,
        backdropFilters,
      })
    const filters = () =>
      canvasFrames(canvasElement).map(({ contentDocument }) => {
        const body = contentDocument!.body
        body.style.backdropFilter = 'blur(4px)'
        return getComputedStyle(body).backdropFilter
      })
    expect(filters()).toEqual(['blur(4px)', 'blur(4px)'])
    await show(1, false)
    await waitFor(() => expect(filters()).toEqual(['none', 'none']))

    const { frames } = peer.configuration
    await peer.client.request('configure', {
      ...peer.configuration,
      frames: [...frames, { frameId: 'page-3', width: 768 }],
    })
    await waitFor(() => expect(filters()).toEqual(['none', 'none', 'none']))

    await show(2)
    await waitFor(() =>
      expect(filters()).toEqual(['blur(4px)', 'blur(4px)', 'blur(4px)']),
    )
  },
})

/** Lets the web view zoom the canvas from 10% to 1000% without user scaling, keeping what else the page's viewport sets. */
export const Viewport = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: SCROLLING }),
  render,
  play: async () => {
    await waitFor(() =>
      expect(
        [
          ...document.querySelectorAll<HTMLMetaElement>(
            'meta[name="viewport"]',
          ),
        ].at(-1)?.content,
      ).toContain(
        'initial-scale=1, minimum-scale=0.1, maximum-scale=10, user-scalable=no',
      ),
    )
  },
})

/** Selects through native's messages, highlights outline rows and asks native to reveal what a tap selected. */
export const Selection = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids } = current()
    await showFrames(peer)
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
    await showFrames(peer)
    const symbolRef = await selectedRect(peer, ids.symbolRef)
    expect(peer.all('overlay').at(-1)?.selection).toMatchObject([
      { nodeId: ids.symbolRef, isSymbol: true },
    ])
    await peer.client.emit('selection.set', { nodeIds: [] })
    expect(
      await peer.client.request('selection.at', {
        point: centerOf(symbolRef),
        extend: false,
      }),
    ).toEqual({ nodeIds: [ids.symbolRef] })
  },
})

/** Asks native to open a symbol on a double click, also while the document is read-only. */
export const SymbolOpening = meta.story({
  beforeEach: symbols.fresh({ readOnly: true }),
  render: symbols.render,
  play: async ({ canvasElement }) => {
    const { peer, doc, ids } = symbols.current()
    await showFrames(peer)
    const symbolId = doc.getSymbolRefId(ids.symbolRef)!
    const rect = await selectedRect(peer, ids.symbolRef)
    const root = within(canvasElement).getByTestId('native-canvas')
    const inside = clientPointIn(root, centerOf(rect))
    doubleClick(root, inside)
    await waitFor(() => expect(peer.all('symbol.open')).toEqual([{ symbolId }]))
  },
})

/** Shows a placeholder for a symbol missing in native's list of live ones, which is outlined like a component and opens nothing, until the list holds the symbol again. */
export const SymbolInTrash = meta.story({
  beforeEach: symbols.fresh(),
  render: symbols.render,
  play: async ({ canvasElement }) => {
    const { peer, doc, ids } = symbols.current()
    const symbolId = doc.getSymbolRefId(ids.symbolRef)!
    const expectShown = async (text: string, isSymbol: boolean) => {
      await waitFor(() => {
        expect(frameTexts(canvasElement)[0]).toContain(text)
        expect(peer.last('overlay')?.selection).toMatchObject([
          { nodeId: ids.symbolRef, isSymbol },
        ])
      })
      const point = centerOf(await selectedRect(peer, ids.symbolRef))
      const { node } = await peer.client.request('node.at', { point })
      expect(node).toMatchObject({ nodeId: ids.symbolRef, isSymbol })
      const root = within(canvasElement).getByTestId('native-canvas')
      doubleClick(root, clientPointIn(root, point))
    }
    await showFrames(peer)
    await selectedRect(peer, ids.symbolRef)
    await expectShown('Shared banner', true)
    await waitFor(() => expect(peer.all('symbol.open')).toHaveLength(1))
    await peer.client.emit('symbols.live', { symbolIds: [] })
    await expectShown('Symbol in Trash', false)
    await peer.client.emit('symbols.live', { symbolIds: [symbolId] })
    await expectShown('Shared banner', true)
    await waitFor(() => expect(peer.all('symbol.open')).toHaveLength(2))
  },
})

const SECTION_PADDING = 24
const EMPTY_SLOT = 80

/** Shows the frames and reads the rects of `nodeIds` in the primary frame, leaving nothing selected. */
async function shownRects<const T extends readonly string[]>(
  peer: NativePeer,
  nodeIds: T,
) {
  await showFrames(peer)
  const rects = await selectedRects(peer, nodeIds)
  await peer.client.emit('selection.set', { nodeIds: [] })
  await waitFor(() =>
    expect(peer.last('selection.changed')).toEqual({ nodeIds: [] }),
  )
  return rects
}

function expectNear(actual: Rect | undefined, expected: Rect) {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(actual?.[key]).toBeCloseTo(expected[key], 0)
  }
}

/** Names the node under a point without selecting it, and where dragged nodes land: before or after a node by the half the point is over, inside a component through its free space or an empty slot, in the frame the point is in; nowhere over a dragged node or where the rules refuse one of them. */
export const Drag = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids } = current()
    const [banner, first, second] = await shownRects(peer, [
      ids.banner,
      ids.first,
      ids.second,
    ])
    const pressed = await peer.client.request('node.at', {
      point: centerOf(second),
    })
    expect(pressed).toMatchObject({
      node: { nodeId: ids.second, label: 'Second card' },
      editsText: false,
    })
    expect(pressed.node?.rects.map(({ frameId }) => frameId)).toEqual([
      'page-1',
      'page-2',
    ])
    const onMobile = pressed.node!.rects[1]!.rect
    expect(
      await peer.client.request('node.at', {
        point: { x: banner.x - 20, y: banner.y - 20 },
      }),
    ).toEqual({ node: null, editsText: false })
    expect(peer.last('selection.changed')).toEqual({ nodeIds: [] })

    const dropAt = async (nodeIds: string[], point: Point) =>
      (await peer.client.request('node.dropTarget', { nodeIds, point })).drop
    const middle = second.x + second.width / 2
    const before = await dropAt([ids.banner], { x: middle, y: second.y + 2 })
    expect(before).toMatchObject({
      target: { targetId: ids.second, position: 'before' },
      frameId: 'page-1',
      direction: 'vertical',
    })
    expectNear(before?.rect, second)
    expect(
      await dropAt([ids.first], {
        x: middle,
        y: second.y + second.height - 2,
      }),
    ).toMatchObject({ target: { targetId: ids.second, position: 'after' } })
    expect(
      await dropAt([ids.banner, ids.first], { x: middle, y: second.y + 2 }),
    ).toMatchObject({ target: { targetId: ids.second, position: 'before' } })
    expect(
      await dropAt([ids.banner], { x: middle, y: first.y + first.height + 2 }),
    ).toMatchObject({ target: { targetId: ids.section, position: 'inside' } })
    expect(
      await dropAt([ids.section], { x: middle, y: banner.y + 2 }),
    ).toMatchObject({ target: { targetId: ids.banner, position: 'before' } })
    const mobile = await dropAt([ids.banner], {
      x: onMobile.x + onMobile.width / 2,
      y: onMobile.y + 2,
    })
    expect(mobile).toMatchObject({
      target: { targetId: ids.second, position: 'before' },
      frameId: 'page-2',
    })
    expectNear(mobile?.rect, onMobile)

    expect(await dropAt([ids.second], centerOf(second))).toBeNull()
    expect(await dropAt([ids.banner, ids.section], centerOf(second))).toBeNull()
    expect(
      await dropAt([ids.banner], { x: banner.x - 20, y: banner.y - 20 }),
    ).toBeNull()

    current().doc.deleteNode(ids.first)
    current().doc.deleteNode(ids.second)
    const section = await selectedRect(peer, ids.section)
    const slot = await dropAt([ids.banner], {
      x: middle,
      y: section.y + section.height - SECTION_PADDING - EMPTY_SLOT / 2,
    })
    expect(slot).toMatchObject({
      target: { targetId: ids.slot, position: 'inside' },
    })
    expect(slot?.rect.height).toBeCloseTo(EMPTY_SLOT, 0)
  },
})

/** Tells where a new component lands: over a node where dragged nodes do, by the rules for its type; off every node after the root's last component, in the frame nearest to the point; in an empty document inside the root, with that frame as rect; nowhere for a component nothing takes. */
export const InsertDrop = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids, doc } = current()
    const [banner, second, section] = await shownRects(peer, [
      ids.banner,
      ids.second,
      ids.section,
    ])
    const landingOf = async (content: InsertContent, point: Point) =>
      (await peer.client.request('node.insertTarget', { content, point })).drop
    const insertAt = (type: string, point: Point) =>
      landingOf({ kind: 'component', type }, point)
    const middle = second.x + second.width / 2
    const overCard = await insertAt('card', { x: middle, y: second.y + 2 })
    expect(overCard).toMatchObject({
      target: { targetId: ids.second, position: 'before' },
      frameId: 'page-1',
      direction: 'vertical',
    })
    expectNear(overCard?.rect, second)
    expect(
      await insertAt('section', { x: middle, y: banner.y + 2 }),
    ).toMatchObject({ target: { targetId: ids.banner, position: 'before' } })
    expect(await insertAt('section', centerOf(second))).toMatchObject({
      target: { targetId: ids.section },
    })

    const [desktop, mobile] = peer.last('frames.layout')!.frames
    const below = await insertAt('card', {
      x: middle,
      y: desktop!.rect.y + desktop!.rect.height + 200,
    })
    expect(below).toMatchObject({
      target: { targetId: ids.section, position: 'after' },
      frameId: 'page-1',
      direction: 'vertical',
    })
    expectNear(below?.rect, section)
    expect(
      await insertAt('card', {
        x: mobile!.rect.x + mobile!.rect.width + 200,
        y: 100,
      }),
    ).toMatchObject({
      target: { targetId: ids.section, position: 'after' },
      frameId: 'page-2',
    })
    const footer = { kind: 'symbol', symbolId: 'footer', name: '' } as const
    expect(await landingOf(footer, centerOf(second))).toMatchObject({
      target: { targetId: ids.section },
    })
    expect(await insertAt('nope', centerOf(second))).toBeNull()
    expect(await insertAt('nope', { x: middle, y: -200 })).toBeNull()

    doc.deleteNode(ids.banner)
    doc.deleteNode(ids.section)
    await waitFor(async () => {
      const empty = await insertAt('card', { x: -50, y: -50 })
      expect(empty).toMatchObject({
        target: { targetId: 'root', position: 'inside' },
        frameId: 'page-1',
        direction: 'vertical',
      })
      const frame = peer.last('frames.layout')!.frames[0]!.rect
      expectNear(empty?.rect, { ...frame, x: banner.x, y: banner.y })
    })
  },
})

/** Lists the components a place takes, adds one there as one undo step and selects it, places by the selection without a target, refuses what a place does not take, and tells where the selected node takes a component. */
export const Insert = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async () => {
    const { peer, ids, doc } = current()
    await showFrames(peer)
    const inSlot = { targetId: ids.slot, position: 'inside' } as const
    const { options } = await peer.client.request('node.insertOptions', {
      target: inSlot,
    })
    expect(options.map(({ type, disabled }) => [type, disabled])).toEqual([
      ['banner', false],
      ['card', false],
    ])
    expect(options[0]?.icon?.svg).toContain('lucide-megaphone')

    const card = await peer.client.request('node.insert', {
      content: { kind: 'component', type: 'card' },
      target: inSlot,
    })
    expect(doc.getChildren(ids.slot)).toEqual([
      ids.first,
      ids.second,
      card.nodeId,
    ])
    await waitFor(() =>
      expect(peer.last('selection.node')?.node).toMatchObject({
        nodeId: card.nodeId,
        insertsAfter: true,
      }),
    )
    expect(peer.last('selection.changed')).toEqual({ nodeIds: [card.nodeId] })

    const bySelection = await peer.client.request('node.insertOptions', {
      target: null,
    })
    expect(
      bySelection.options
        .filter(({ disabled }) => !disabled)
        .map(({ type }) => type),
    ).toEqual(['banner', 'card'])
    const banner = await peer.client.request('node.insert', {
      content: { kind: 'component', type: 'banner' },
      target: null,
    })
    expect(doc.getChildren(ids.slot).at(-1)).toBe(banner.nodeId)
    expect(await peer.client.request('history.undo', {})).toEqual({ ran: true })
    expect(doc.getChildren(ids.slot).at(-1)).toBe(card.nodeId)

    await expect(
      peer.client.request('node.insert', {
        content: { kind: 'component', type: 'section' },
        target: inSlot,
      }),
    ).rejects.toMatchObject({ code: 'rejected' })
    const commands = await peer.client.request('node.commands', {
      nodeIds: [ids.section],
      snapshot: null,
    })
    expect(commands.insert.map(({ target, slot }) => [target, slot])).toEqual([
      [{ targetId: ids.section, position: 'before' }, null],
      [{ targetId: ids.section, position: 'after' }, null],
      [inSlot, 'Content'],
    ])
  },
})

async function pointerOnFirst(canvasElement: HTMLElement) {
  const { peer, ids } = current()
  await showFrames(peer)
  const first = centerOf(await selectedRect(peer, ids.first))
  await peer.client.emit('selection.set', { nodeIds: [] })
  const root = within(canvasElement).getByTestId('native-canvas')
  return { peer, ids, pointer: pointerAt(root, clientPointIn(root, first)) }
}

/** With pointer input the page hovers and selects the node under the pointer; after native paused hover, once it moves again. */
export const PointerInput = meta.story({
  beforeEach: fresh({ input: 'pointer' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, pointer } = await pointerOnFirst(canvasElement)
    pointer('pointermove', { pointerType: 'mouse' })
    await waitFor(() =>
      expect(peer.last('overlay')?.hover?.nodeId).toBe(ids.first),
    )
    await peer.client.emit('pointer.hover', { enabled: false, inside: true })
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())
    await peer.client.emit('pointer.hover', { enabled: true, inside: true })
    await nextFrame()
    await nextFrame()
    expect(peer.last('overlay')?.hover).toBeNull()
    pointer('pointermove', { pointerType: 'mouse' })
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
    pointer('pointerleave', { pointerType: 'mouse' })
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())
  },
})

/** With touch input a mouse or trackpad still hovers the node under it and selects nothing; touches hover nothing. */
export const PointerOnTouch = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, pointer } = await pointerOnFirst(canvasElement)
    pointer('pointermove', { pointerType: 'touch' })
    await nextFrame()
    await nextFrame()
    expect(peer.last('overlay')?.hover).toBeNull()
    pointer('pointermove', { pointerType: 'mouse' })
    pointer('pointerdown', { button: 0, pointerType: 'mouse' })
    await waitFor(() =>
      expect(peer.last('overlay')?.hover?.nodeId).toBe(ids.first),
    )
    expect(peer.last('selection.changed')).toEqual({ nodeIds: [] })
    pointer('pointerleave', { pointerType: 'mouse' })
    await waitFor(() => expect(peer.last('overlay')?.hover).toBeNull())
  },
})

const AVATAR = '0b4f5c4e-7f3a-4d55-9a57-3c4b0c2d1e6f'

/** Lists the other users in the room and marks what they edit as the web editor does: one marker per claimed node, shared by everyone who claims it, an agent's edits as the agent's and a claim inside a narrower one of the same actor dropped; selecting claims nothing. A marker stays for the web editor's minimum after its claim went. */
export const Presence = meta.story({
  beforeEach: fresh(),
  render,
  play: async () => {
    const { peer, ids, awareness } = current()
    await showFrames(peer)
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
    expect(peer.last('overlay')?.remote).toHaveLength(3)
    await waitFor(() => expect(peer.last('overlay')?.remote).toEqual([]), {
      timeout: MIN_VISIBLE_MS + 1000,
    })
  },
})

/**
 * Shares the native user's mouse over the canvas with the room by the node
 * under it, and reports the others' pointers in world coordinates through the
 * frame closest in width to theirs, also after native moved it or gave it
 * another width. A touch shares nothing; native's drags keep what is shared, and
 * the pointer leaving the canvas withdraws it. While native reports it off
 * the canvas a move shares nothing, until native reports it back.
 */
export const Pointers = meta.story({
  beforeEach: fresh({ input: 'pointer' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, awareness } = current()
    await showFrames(peer)
    await waitFor(() =>
      expect(peer.last('presence.pointers')).toEqual({ pointers: [] }),
    )
    const ada = { clientId: 7, name: 'Ada', color: '#aa3355' }
    const inMobile = { frame: 390, node: null, doc: 'root' }
    awareness.setRemoteState(7, {
      user: { name: ada.name, color: ada.color },
      pointer: { ...inMobile, x: 10, y: 40 },
    })
    awareness.setRemoteState(8, {
      user: { name: 'Grace', color: '#3355aa' },
      pointer: { ...inMobile, x: 5, y: 5, doc: 'symbol-1' },
    })
    await waitFor(() =>
      expect(peer.last('presence.pointers')).toEqual({
        pointers: [
          { ...ada, point: { x: 1144 + BORDER + 10, y: BORDER + 40 } },
        ],
      }),
    )
    await peer.client.emit('frames.move', {
      frameId: 'page-2',
      origin: { x: 1200, y: 60 },
    })
    await waitFor(() =>
      expect(peer.last('presence.pointers')?.pointers[0]?.point).toEqual({
        x: 1200 + BORDER + 10,
        y: 60 + BORDER + 40,
      }),
    )

    const shared = () => awareness.getLocalState()?.['pointer']
    const root = within(canvasElement).getByTestId('native-canvas')
    const pointer = pointerAt(root, clientPointIn(root, { x: 1210, y: 100 }))
    pointer('pointermove', { pointerType: 'touch' })
    await nextFrame()
    expect(shared()).toBeUndefined()
    pointer('pointermove', { pointerType: 'mouse' })
    const overBanner = { frame: 375, node: ids.banner, doc: 'root' }
    await waitFor(() => expect(shared()).toMatchObject(overBanner))
    const own = shared() as { x: number }
    awareness.setRemoteState(7, {
      user: { name: ada.name, color: ada.color },
      pointer: own,
    })
    const adaPoint = () => peer.last('presence.pointers')?.pointers[0]?.point
    await waitFor(() =>
      expect(adaPoint()).toEqual({
        x: expect.closeTo(1210, 1),
        y: expect.closeTo(100, 1),
      }),
    )
    await peer.client.emit('pointer.hover', { enabled: false, inside: true })
    await nextFrame()
    expect(shared()).toEqual(own)
    await peer.client.emit('pointer.hover', { enabled: false, inside: false })
    await waitFor(() => expect(shared()).toBeNull())
    pointer('pointermove', { pointerType: 'mouse' })
    await nextFrame()
    expect(shared()).toBeNull()
    await peer.client.emit('pointer.hover', { enabled: true, inside: true })
    await waitFor(() => expect(shared()).toMatchObject(overBanner))
    pointer('pointerleave', { pointerType: 'mouse' })
    await waitFor(() => expect(shared()).toBeNull())

    await peer.client.request('configure', {
      ...peer.configuration,
      frames: [
        { frameId: 'page-1', width: 1024 },
        { frameId: 'page-2', width: 750 },
      ],
    })
    const mobile = canvasFrames(canvasElement)[1]!
    await waitFor(() => {
      expect(mobile.clientWidth).toBe(750)
      const banner = getElementRect(
        mobile.contentDocument!.querySelector(
          `[data-node-id="${ids.banner}"]`,
        )!,
      )
      expect(adaPoint()?.x).toBeCloseTo(
        1200 + BORDER + banner.left + own.x * banner.width,
        1,
      )
    })

    awareness.setRemoteState(7, null)
    await waitFor(() =>
      expect(peer.last('presence.pointers')).toEqual({ pointers: [] }),
    )
  },
})

/** Streams presence, pointers and the outline, and follows a camera, only for a native that announced them: before, it reports no users or pointers, scrolls its world, marks nothing others edit, shares no pointer, sends no outline and asks for no reveal; a configure that announces them turns them on, and the world follows the camera native shows. */
export const AnnouncedCapabilities = meta.story({
  beforeEach: fresh({ input: 'touch', capabilities: ['canvas'] }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids, awareness } = current()
    awareness.setRemoteState(7, {
      user: { name: 'Ada', color: '#aa3355' },
      editing: { doc: 'root', targets: [{ node: ids.banner }] },
      pointer: { frame: 1024, node: null, x: 10, y: 20, doc: 'root' },
    })
    await showFrames(peer)
    const root = within(canvasElement).getByTestId('native-canvas')
    const mouse = pointerAt(root, clientPointIn(root, { x: 30, y: 30 }))
    mouse('pointermove', { pointerType: 'mouse' })
    const point = centerOf(await selectedRect(peer, ids.banner))
    const pick = () =>
      peer.client.request('selection.at', { point, extend: false })
    await pick()
    await showFrames(peer)
    expect(peer.last('overlay')?.remote).toEqual([])
    expect(awareness.getLocalState()?.['pointer']).toBeUndefined()
    expect(
      (
        [
          'presence.users',
          'presence.pointers',
          'outline.snapshot',
          'outline.icons',
          'outline.reveal',
        ] as const
      ).flatMap((type) => peer.all(type)),
    ).toEqual([])
    expect(root.dataset['viewport']).toBe('scroll')

    await peer.client.request('configure', {
      ...peer.configuration,
      capabilities: [...CAPABILITIES],
    })
    await waitFor(() =>
      expect(peer.last('presence.users')?.users).toMatchObject([
        { name: 'Ada' },
      ]),
    )
    await waitFor(() => expect(peer.last('overlay')?.remote).toHaveLength(1))
    await waitFor(() =>
      expect(peer.last('presence.pointers')?.pointers).toMatchObject([
        { name: 'Ada', point: { x: BORDER + 10, y: BORDER + 20 } },
      ]),
    )
    await waitFor(() => {
      pointerAt(root, clientPointIn(root, { x: 30, y: 30 }))('pointermove', {
        pointerType: 'mouse',
      })
      expect(awareness.getLocalState()?.['pointer']).toMatchObject({
        frame: 1024,
      })
    })
    await waitFor(() =>
      expect(peer.last('outline.snapshot')?.rows.length).toBeGreaterThan(0),
    )
    await pick()
    await waitFor(() =>
      expect(peer.all('outline.reveal')).toEqual([{ nodeId: ids.banner }]),
    )
    expect(root.dataset['viewport']).toBe('camera')
    await peer.client.emit('camera.show', {
      camera: { x: 0, y: 0, scale: 1 },
      generation: 5,
      sharp: false,
    })
    const marker = within(canvasElement).getByTestId('native-canvas-marker')
    await waitFor(() => expect(marker.style.transform).toBe('translateX(5px)'))
  },
})

function canvasFrames(canvasElement: HTMLElement) {
  return [
    ...within(canvasElement)
      .getByTestId('native-canvas')
      .querySelectorAll('iframe'),
  ]
}

function frameTexts(canvasElement: HTMLElement) {
  return canvasFrames(canvasElement).map(
    (iframe) => iframe.contentDocument?.body.textContent ?? '',
  )
}

function panelPaddings(canvasElement: HTMLElement) {
  return canvasFrames(canvasElement).map(
    (iframe) =>
      iframe.contentDocument?.querySelector('h3')?.parentElement?.style
        .paddingTop,
  )
}

/** Shows the frames and selects the panel; `node` reads the last selection.node report. */
async function selectPanel() {
  const { peer, ids } = panels.current()
  await showFrames(peer)
  await peer.client.emit('selection.set', { nodeIds: [ids.panel] })
  return { peer, ids, node: () => peer.last('selection.node')?.node }
}

/** Reports the selected component's parent and editor actions as its props, its api in every frame and its place change, runs them as edits, and refuses them read-only. */
export const NodeActions = meta.story({
  beforeEach: panels.fresh(),
  render: panels.render,
  play: async ({ canvasElement }) => {
    const { peer, ids, node } = await selectPanel()
    await waitFor(() =>
      expect(node()).toMatchObject({
        nodeId: ids.panel,
        parentId: ids.container,
      }),
    )
    expect(node()?.actions.map(({ id }) => id)).toEqual([
      'toggle',
      'next',
      'reset',
    ])
    expect(node()?.actions[0]?.icon?.svg).toContain('lucide-chevron-down')

    const run = (actionId: string) =>
      peer.client.request('node.runAction', { nodeId: ids.panel, actionId })
    expect(await run('toggle')).toEqual({ ran: true })
    await waitFor(() =>
      expect(node()?.actions[0]?.icon?.svg).toContain('lucide-chevron-up'),
    )
    await waitFor(() =>
      expect(frameTexts(canvasElement)).toEqual([
        expect.stringContaining('Slide 1'),
        expect.stringContaining('Slide 1'),
      ]),
    )
    expect(await run('next')).toEqual({ ran: true })
    await waitFor(() => expect(node()?.actions[1]?.disabled).toBe(false))
    expect(await run('next')).toEqual({ ran: true })
    await waitFor(() => expect(node()?.actions[1]?.disabled).toBe(true))
    expect(await run('next')).toEqual({ ran: false })
    expect(frameTexts(canvasElement)).toEqual([
      expect.stringContaining('Slide 3'),
      expect.stringContaining('Slide 3'),
    ])

    await peer.client.request('node.move', {
      nodeIds: [ids.panel],
      target: { targetId: ids.container, position: 'after' },
    })
    await waitFor(() => expect(node()?.parentId).toBeNull())

    await peer.client.emit('selection.set', { nodeIds: [] })
    await waitFor(() => expect(node()).toBeNull())
  },
})

/** Reports the selected component's spacing knobs as their props change; a drag writes rounded, bounded values of its own knob as one undo step and ignores steps, a cancelled one writes nothing, and each step outside a drag is its own undo step. */
export const NodeKnobs = meta.story({
  beforeEach: panels.fresh(),
  render: panels.render,
  play: async ({ canvasElement }) => {
    const { peer, ids, node } = await selectPanel()
    const knob = () => node()?.knobs[0]
    await waitFor(() =>
      expect(knob()).toEqual({
        key: 'paddingTop:top:inside',
        side: 'top',
        placement: 'inside',
        label: 'Padding top',
        min: 0,
        max: 64,
        step: 4,
        value: 16,
        text: 'Padding top: 16px',
      }),
    )
    const ref = { nodeId: ids.panel, key: 'paddingTop:top:inside' }
    const set = (value: number) =>
      peer.client.emit('knob.set', { ...ref, value })

    await peer.client.emit('knob.begin', ref)
    await set(30)
    await waitFor(() => expect(knob()?.value).toBe(32))
    await set(100)
    await waitFor(() => expect(knob()?.text).toBe('Padding top: 64px'))
    expect(panelPaddings(canvasElement)).toEqual(['64px', '64px'])
    await peer.client.emit('knob.end', { cancel: true })
    await waitFor(() => expect(knob()?.value).toBe(16))

    await peer.client.emit('knob.begin', ref)
    await set(12)
    await set(20)
    await peer.client.emit('knob.step', { ...ref, steps: 1 })
    await peer.client.emit('knob.end', { cancel: false })
    await waitFor(() => expect(knob()?.value).toBe(20))
    await peer.client.request('history.undo', {})
    await waitFor(() => expect(knob()?.value).toBe(16))

    await set(8)
    await peer.client.emit('knob.step', { ...ref, steps: 1 })
    await waitFor(() => expect(knob()?.value).toBe(20))
    await peer.client.emit('knob.step', { ...ref, steps: -10 })
    await waitFor(() => expect(knob()?.value).toBe(0))
    await peer.client.request('history.undo', {})
    await waitFor(() => expect(knob()?.value).toBe(20))
    await peer.client.emit('knob.begin', { ...ref, key: 'margin' })
    await set(40)
    await peer.client.emit('knob.step', { ...ref, steps: 1 })
    await waitFor(() => expect(knob()?.value).toBe(24))
  },
})

/** Still reports the actions and knobs and lists what could be added read-only, and refuses running, moving or adding. */
export const NodeActionsReadOnly = meta.story({
  beforeEach: panels.fresh({ readOnly: true }),
  render: panels.render,
  play: async () => {
    const { peer, ids, node } = await selectPanel()
    await waitFor(() => expect(node()?.actions).toHaveLength(3))
    expect(node()?.knobs).toHaveLength(1)
    await expect(
      peer.client.request('node.runAction', {
        nodeId: ids.panel,
        actionId: 'toggle',
      }),
    ).rejects.toMatchObject({ code: 'read_only' })
    await expect(
      peer.client.emit('knob.begin', {
        nodeId: ids.panel,
        key: 'paddingTop:top:inside',
      }),
    ).rejects.toMatchObject({ code: 'read_only' })
    const { options } = await peer.client.request('node.insertOptions', {
      target: null,
    })
    expect(options.some(({ type }) => type === 'panel')).toBe(true)
    await expect(
      peer.client.request('node.insert', {
        content: { kind: 'component', type: 'panel' },
        target: null,
      }),
    ).rejects.toMatchObject({ code: 'read_only' })
  },
})

/** The rendered component of `nodeId` in every frame, inside its node wrapper. */
function componentElements(canvasElement: HTMLElement, nodeId: string) {
  return canvasFrames(canvasElement).map((iframe) =>
    iframe.contentDocument!.querySelector<HTMLElement>(
      `[data-node-id="${nodeId}"] > *`,
    )!,
  )
}

/** Follows a selected node an inline style moves, as a slider's script does, and reads it again once selected after a stylesheet moved it. */
export const MovedNodes = meta.story({
  beforeEach: fresh({ input: 'touch' }),
  render,
  play: async ({ canvasElement }) => {
    const { peer, ids } = current()
    await showFrames(peer)
    await waitFor(() =>
      expect(
        canvasFrames(canvasElement).every(
          (iframe) => iframe.closest('[data-ready]') !== null,
        ),
      ).toBe(true),
    )
    const first = await selectedRect(peer, ids.first)
    await nextFrame()
    await nextFrame()
    const shown = () =>
      peer
        .last('overlay')
        ?.selection.find(({ nodeId }) => nodeId === ids.first)
        ?.rects.find(({ frameId }) => frameId === 'page-1')?.rect
    for (const card of componentElements(canvasElement, ids.first)) {
      card.style.transform = 'translateX(-20px)'
    }
    await waitFor(() => expect(shown()?.x).toBeCloseTo(first.x - 20))

    for (const iframe of canvasFrames(canvasElement)) {
      const frameDocument = iframe.contentDocument!
      const rule = frameDocument.createElement('style')
      rule.textContent = `[data-node-id="${ids.first}"] > * { translate: 0 30px }`
      frameDocument.head.append(rule)
    }
    await selectedRect(peer, ids.second)
    const moved = await selectedRect(peer, ids.first)
    expect(moved.x).toBeCloseTo(first.x - 20)
    expect(moved.y).toBeCloseTo(first.y + 30)
  },
})
