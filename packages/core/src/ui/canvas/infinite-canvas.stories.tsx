import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { getRenderedScale } from './geometry.js'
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

function getCanvasParts(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  return {
    root: canvas.getByTestId<HTMLDivElement>('infinite-canvas-root'),
    camera: canvas.getByTestId<HTMLDivElement>('infinite-canvas-camera'),
    content: canvas.getByTestId<HTMLDivElement>('infinite-canvas-content'),
  }
}

function parseScale(transform: string) {
  return Number(/scale\(([^)]+)\)/u.exec(transform)?.[1])
}

function dispatchZoomWheel(root: HTMLElement, deltaY: number) {
  root.dispatchEvent(
    new WheelEvent('wheel', {
      deltaY,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const awaitCameraIdle = (camera: HTMLDivElement) =>
  waitFor(() => expect(parseScale(camera.style.transform)).toBe(1))

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })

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
