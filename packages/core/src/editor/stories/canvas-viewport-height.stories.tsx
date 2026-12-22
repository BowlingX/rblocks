'use client'

import { type ReactNode, useId, useState } from 'react'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'
import { withParentStyle } from '#frame/__fixtures__/parent-style.js'
import { HELD_PROBE_PX } from '#frame/content-height.js'

import { EditorIframe } from '../iframe/editor-iframe.js'
import { UndoManagerProvider } from '../undo-context.js'

const FRAME_CLASS = 'viewport-guard-frame'
const VIEWPORT_HEIGHT = 600
const REST_HEIGHT = 200

const heightWrites = { count: 0 }

function countHeightWrites(element: HTMLDivElement | null) {
  if (!element) return
  heightWrites.count = 0
  const observer = new MutationObserver((records) => {
    heightWrites.count += records.filter(
      (record) =>
        record.target instanceof Element &&
        record.target.classList.contains(FRAME_CLASS),
    ).length
  })
  observer.observe(element, { subtree: true, attributeFilter: ['style'] })
  return () => observer.disconnect()
}

const shellStyle = { width: '100vw', height: '100vh' } as const
const frameStyle = { width: 400 } as const

function GuardFrame({ children }: { children: ReactNode }) {
  const [undoManager] = useState(
    () => new Y.UndoManager(new Y.Doc().getMap('story')),
  )
  return (
    <UndoManagerProvider undoManager={undoManager}>
      <EditorCanvasProvider>
        <div ref={countHeightWrites} style={shellStyle}>
          <EditorCanvas>
            <EditorIframe
              id={useId()}
              className={FRAME_CLASS}
              style={frameStyle}
              viewportHeight={VIEWPORT_HEIGHT}
              data-testid="guard-iframe"
            >
              {children}
            </EditorIframe>
          </EditorCanvas>
        </div>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}

const rest = <div style={{ height: REST_HEIGHT }}>More content</div>

async function frameOf(canvasElement: HTMLElement) {
  const iframe =
    await within(canvasElement).findByTestId<HTMLIFrameElement>('guard-iframe')
  const container = iframe.closest<HTMLElement>(`.${FRAME_CLASS}`)!
  await waitFor(() => expect(container.style.height).not.toBe(''))
  return { iframe, container }
}

/** The height the frame holds once it stopped changing for 20 animation frames; rejects when it still changes after 120. */
function settledHeight(container: HTMLElement) {
  return new Promise<number>((resolve, reject) => {
    let height = container.style.height
    let stable = 0
    let frames = 0
    const check = () => {
      frames += 1
      stable = container.style.height === height ? stable + 1 : 0
      height = container.style.height
      if (stable === 20) resolve(Number(height.slice(0, -'px'.length)))
      else if (frames === 120) reject(new Error(`Still resizing at ${height}`))
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

/**
 * Canvas frames follow their content height. Content in raw viewport units
 * grows with the frame: a `min-height: 100svh` block followed by more content
 * would grow it forever. The guard stops it once it grew by more than the
 * viewport height, with no extra layout reads, and warns once.
 */
const meta = preview.meta({
  title: 'Editor/Canvas Viewport Height',
  parameters: { layout: 'fullscreen' },
})

const runawayHero = (minHeight: string, maxViewports: number) => ({
  render: () => (
    <GuardFrame>
      <div style={{ minHeight }}>Hero sized with {minHeight}</div>
      {rest}
    </GuardFrame>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { container } = await frameOf(canvasElement)
    const height = await settledHeight(container)

    expect(heightWrites.count).toBeLessThanOrEqual(8)
    expect(height).toBeLessThan(VIEWPORT_HEIGHT * maxViewports)
  },
})

export const StopsRunawayViewportUnits = meta.story({
  ...runawayHero('100svh', 4),
})

/** Content taller than the viewport, like a `150svh` hero, grows the frame faster than it grows itself; the guard stops that too. */
export const StopsFasterGrowingViewportUnits = meta.story({
  ...runawayHero('150svh', 20),
})

/** `var(--rblocks-viewport-height, 100svh)` gives the hero the preset viewport height, so the frame settles right away. */
export const ViewportVariableKeepsPresetHeight = meta.story({
  render: () => (
    <GuardFrame>
      <div style={{ minHeight: 'var(--rblocks-viewport-height, 100svh)' }}>
        Hero sized with the viewport variable
      </div>
      {rest}
    </GuardFrame>
  ),
  play: async ({ canvasElement }) => {
    const { iframe, container } = await frameOf(canvasElement)
    const root = iframe.contentDocument!.documentElement

    expect(await settledHeight(container)).toBe(VIEWPORT_HEIGHT + REST_HEIGHT)
    expect(heightWrites.count).toBeLessThanOrEqual(2)
    expect(root.dataset['rblocksSurface']).toBe('canvas')
    expect(root.style.getPropertyValue('--rblocks-viewport-height')).toBe(
      `${VIEWPORT_HEIGHT}px`,
    )
  },
})

/** A mirrored body class such as Tailwind's `min-h-screen` gives the frame's body no height, so a short page keeps a short frame. */
export const IgnoresMirroredScreenHeightClasses = meta.story({
  beforeEach: withParentStyle(
    '.screen-tall { min-height: 100vh; }',
    'screen-tall',
  ),
  render: () => (
    <GuardFrame>
      <div style={{ height: 100 }}>Short page</div>
    </GuardFrame>
  ),
  play: async ({ canvasElement }) => {
    const { iframe, container } = await frameOf(canvasElement)

    expect(iframe.contentDocument!.body).toHaveClass('screen-tall')
    expect(await settledHeight(container)).toBe(100)
  },
})

/** The frame does not scroll, so its page takes the whole width even when the site keeps room for a scrollbar. */
export const KeepsNoRoomForScrollbar = meta.story({
  beforeEach: withParentStyle('html { scrollbar-gutter: stable; }'),
  render: () => <GuardFrame>{rest}</GuardFrame>,
  play: async ({ canvasElement }) => {
    const { iframe } = await frameOf(canvasElement)

    const root = iframe.contentDocument!.documentElement
    await waitFor(() =>
      expect(
        root.ownerDocument.querySelector('[data-testid="parent-style"]'),
      ).not.toBeNull(),
    )
    expect(getComputedStyle(root).scrollbarGutter).toBe('auto')
  },
})

function GrowingPage() {
  const [blocks, setBlocks] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setBlocks((count) => count + 1)}>
        Add block
      </button>
      <GuardFrame>
        <div style={{ minHeight: '100svh' }}>Hero sized with 100svh</div>
        {rest}
        {Array.from({ length: blocks }, (_, index) => (
          <div key={index} style={{ height: 100 }}>
            Block {index + 1}
          </div>
        ))}
      </GuardFrame>
    </>
  )
}

/** Blocks added after the guard held the frame still grow it, each by its own height and the five pixels the guard probes with. */
export const KeepsGrowingWithNewBlocks = meta.story({
  render: () => <GrowingPage />,
  play: async ({ canvasElement, userEvent }) => {
    const { container } = await frameOf(canvasElement)
    const addBlock = async (height: number) => {
      await userEvent.click(within(canvasElement).getByText('Add block'))
      const grown = await settledHeight(container)
      expect(grown).toBe(height + 100 + HELD_PROBE_PX)
      return grown
    }

    await Array.from({ length: 5 }).reduce<Promise<number>>(
      async (height) => await addBlock(await height),
      settledHeight(container),
    )
  },
})

/** A page of only fixed elements measures no height, but its frame keeps the container's minimum, so they stay visible. */
export const ShowsFixedOnlyContent = meta.story({
  render: () => (
    <GuardFrame>
      <header style={{ position: 'fixed', inset: '0 0 auto', height: 80 }}>
        Fixed header
      </header>
    </GuardFrame>
  ),
  play: async ({ canvasElement }) => {
    const { iframe } = await frameOf(canvasElement)

    const header = iframe.contentDocument!.querySelector('header')!
    await waitFor(() => expect(iframe.clientHeight).toBeGreaterThan(300))
    expect(header.getBoundingClientRect().height).toBe(80)
  },
})
