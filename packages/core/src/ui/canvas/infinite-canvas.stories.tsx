import { type ReactNode, useCallback } from 'react'

import { getCanvasParts, parseScale } from '@rblocks/fixtures/canvas'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { nextFrame } from '#ui/__fixtures__/pointer-events.js'
import { Button } from '#ui/button'
import { Text } from '#ui/text'

import { type Insets, getRenderedScale } from './geometry.js'
import {
  InfiniteCanvas,
  type InfiniteCanvasRef,
  useCanvasControls,
} from './infinite-canvas.js'

const meta = preview.meta({
  title: 'UI/Canvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
})

function AnimateButton() {
  const controls = useCanvasControls()
  return (
    <Button onClick={() => controls.animateTo(400, 400, 2)}>Animate</Button>
  )
}

function ZoomInButton() {
  const controls = useCanvasControls()
  return <Button onClick={() => controls.zoomIn()}>Zoom in</Button>
}

function dispatchZoomWheel(target: HTMLElement, deltaY: number) {
  const view = target.ownerDocument.defaultView!
  target.dispatchEvent(
    new view.WheelEvent('wheel', {
      deltaY,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const awaitCameraIdle = (camera: HTMLDivElement) =>
  waitFor(() => expect(parseScale(camera.style.transform)).toBe(1))

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

export const WheelCancelsRunningAnimation = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <AnimateButton />
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, content } = getCanvasParts(canvasElement)
    const button = await within(canvasElement).findByRole('button', {
      name: 'Animate',
    })
    await userEvent.click(button)
    root.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 }),
    )
    await sleep(400)
    const settled = getRenderedScale(content)
    expect(Number.isFinite(settled)).toBe(true)
    expect(settled).not.toBeCloseTo(2, 5)
    await nextFrame()
    await nextFrame()
    expect(getRenderedScale(content)).toBe(settled)
  },
})

function GestureFrame() {
  const { attachGestureListeners } = useCanvasControls()
  const attach = useCallback(
    (frame: HTMLIFrameElement) =>
      attachGestureListeners(frame.contentDocument!),
    [attachGestureListeners],
  )
  return (
    <iframe ref={attach} title="Gesture frame" sandbox="allow-same-origin" />
  )
}

/** Ctrl+wheel zoom keeps its step when moving into an iframe, whose event clock starts later. */
export const WheelZoomIntoFrame = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <GestureFrame />
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, camera, content } = getCanvasParts(canvasElement)
    const frame = canvasElement.querySelector('iframe')!
    await awaitCameraIdle(camera)
    dispatchZoomWheel(root, -80)
    const step = getRenderedScale(content)
    expect(step).toBeGreaterThan(1)
    await sleep(50)
    dispatchZoomWheel(frame.contentDocument!.body, -80)
    expect(getRenderedScale(content)).toBeCloseTo(step * step, 2)
  },
})

export const FoldBakesZoomAtSettle = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, camera, content } = getCanvasParts(canvasElement)
    const button = await within(canvasElement).findByRole('button', {
      name: 'This is a Button',
    })
    await awaitCameraIdle(camera)
    dispatchZoomWheel(root, -80)
    const zoom = parseScale(camera.style.transform)
    expect(zoom).toBeGreaterThan(1)
    expect(getRenderedScale(content)).toBeCloseTo(zoom, 2)
    const before = button.getBoundingClientRect()

    await waitFor(() => {
      expect(parseScale(content.style.transform)).toBeCloseTo(zoom, 5)
      expect(parseScale(camera.style.transform)).toBeCloseTo(1, 5)
    })

    const after = button.getBoundingClientRect()
    expect(after.x).toBeCloseTo(before.x, 0)
    expect(after.y).toBeCloseTo(before.y, 0)
    expect(after.width).toBeCloseTo(before.width, 0)
    expect(getRenderedScale(content)).toBeCloseTo(zoom, 2)
  },
})

const zoomRef: { current: InfiniteCanvasRef | null } = { current: null }

/** Zoom steps keep the point under the pointer in place while it is over the canvas, like wheel zoom. */
export const ZoomStepKeepsPointer = meta.story({
  render: () => (
    <InfiniteCanvas ref={zoomRef} center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, camera } = getCanvasParts(canvasElement)
    const button = await within(canvasElement).findByRole('button', {
      name: 'This is a Button',
    })
    await awaitCameraIdle(camera)
    const before = button.getBoundingClientRect()
    const pointer = { clientX: before.left + 10, clientY: before.top + 5 }
    fireEvent.pointerMove(root, pointer)
    const share = (rect: DOMRect) => (pointer.clientX - rect.left) / rect.width

    zoomRef.current!.zoomIn()
    await waitFor(() =>
      expect(button.getBoundingClientRect().width).toBeGreaterThan(
        before.width * 1.1,
      ),
    )
    await sleep(400)
    expect(share(button.getBoundingClientRect())).toBeCloseTo(share(before), 2)
  },
})

const dragRef: { current: InfiniteCanvasRef | null } = { current: null }

export const DragModeExitFoldsZoom = meta.story({
  render: () => (
    <InfiniteCanvas ref={dragRef} center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, camera, content } = getCanvasParts(canvasElement)
    await awaitCameraIdle(camera)
    dragRef.current!.setDragModeEnabled(true)
    dispatchZoomWheel(root, -80)
    const zoom = parseScale(camera.style.transform)
    expect(zoom).toBeGreaterThan(1)
    dragRef.current!.setDragModeEnabled(false)
    expect(parseScale(content.style.transform)).toBeCloseTo(zoom, 5)
    expect(parseScale(camera.style.transform)).toBeCloseTo(1, 5)
    expect(getRenderedScale(content)).toBeCloseTo(zoom, 2)
  },
})

export const AnimationFoldsAtSettle = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <ZoomInButton />
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { camera, content } = getCanvasParts(canvasElement)
    await awaitCameraIdle(camera)
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Zoom in' }),
    )
    await waitFor(
      () => {
        expect(parseScale(content.style.transform)).toBeCloseTo(1.2, 3)
        expect(parseScale(camera.style.transform)).toBeCloseTo(1, 5)
      },
      { timeout: 2000 },
    )
  },
})

const PANELS = { top: 48, right: 280, bottom: 0, left: 240 } satisfies Insets

const panelsStyle = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  borderStyle: 'solid',
  borderColor: 'color-mix(in oklab, var(--blocks-foreground) 12%, transparent)',
  borderWidth: `${PANELS.top}px ${PANELS.right}px ${PANELS.bottom}px ${PANELS.left}px`,
} as const

function PanelsFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'relative', height: '100vh' }}>
      {children}
      <div aria-hidden style={panelsStyle} />
    </div>
  )
}

function Page({
  label,
  width,
  height,
  fit,
}: {
  label: string
  width: number
  height: number
  fit?: boolean
}) {
  return (
    <div
      data-canvas-fit={fit || undefined}
      style={{
        boxSizing: 'border-box',
        width,
        height,
        padding: 24,
        border: '1px solid var(--blocks-border)',
        backgroundColor: 'var(--blocks-card)',
      }}
    >
      <Text variant="heading2">{label}</Text>
    </div>
  )
}

function Pages() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 64 }}>
      <Page label="Desktop 1024" width={1024} height={1400} fit />
      <Page label="Mobile 375" width={375} height={800} />
    </div>
  )
}

/** Without `initialView` the camera opens at 100%, the content centered between the panels (shaded). */
export const InitialCentered = meta.story({
  render: () => (
    <PanelsFrame>
      <InfiniteCanvas center="horizontal" viewportPadding={PANELS}>
        <Pages />
      </InfiniteCanvas>
    </PanelsFrame>
  ),
})

/** `initialView="fit"` zooms out until all content fits between the panels. */
export const InitialFit = meta.story({
  render: () => (
    <PanelsFrame>
      <InfiniteCanvas initialView="fit" viewportPadding={PANELS}>
        <Pages />
      </InfiniteCanvas>
    </PanelsFrame>
  ),
})

const fitWidthRef: { current: InfiniteCanvasRef | null } = { current: null }

/**
 * `initialView="fit-width"` scales the element marked `data-canvas-fit` to the
 * width between the panels (never above 100%) with its top at the top; Reset
 * View returns here.
 */
export const InitialFitWidth = meta.story({
  render: () => (
    <PanelsFrame>
      <InfiniteCanvas
        ref={fitWidthRef}
        initialView="fit-width"
        viewportPadding={PANELS}
      >
        <Pages />
      </InfiniteCanvas>
    </PanelsFrame>
  ),
  play: async ({ canvasElement }) => {
    const { root } = getCanvasParts(canvasElement)
    const page = canvasElement.querySelector<HTMLElement>('[data-canvas-fit]')!
    const expectFitted = () =>
      waitFor(() => {
        const bounds = root.getBoundingClientRect()
        const rect = page.getBoundingClientRect()
        expect(rect.left).toBeCloseTo(bounds.left + PANELS.left, 0)
        expect(rect.right).toBeCloseTo(bounds.right - PANELS.right, 0)
        expect(rect.top).toBeCloseTo(bounds.top + PANELS.top, 0)
      })

    await expectFitted()
    const fittedWidth = page.getBoundingClientRect().width
    fitWidthRef.current!.zoomIn()
    await waitFor(() =>
      expect(page.getBoundingClientRect().width).toBeGreaterThan(fittedWidth),
    )
    fitWidthRef.current!.resetView()
    await expectFitted()
  },
})
