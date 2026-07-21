import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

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
    content: canvas.getByTestId<HTMLDivElement>('infinite-canvas-content'),
  }
}

function parseScale(transform: string) {
  return Number(/scale\(([^)]+)\)/u.exec(transform)?.[1])
}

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
    const settled = content.style.transform
    const scale = parseScale(settled)
    expect(Number.isFinite(scale)).toBe(true)
    expect(scale).not.toBe(2)
    await nextFrame()
    await nextFrame()
    expect(content.style.transform).toBe(settled)
  },
})

export const WheelPanTogglesWillChange = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { root, content } = getCanvasParts(canvasElement)
    await waitFor(() => expect(content.style.willChange).toBe(''))
    root.dispatchEvent(
      new WheelEvent('wheel', {
        deltaX: 10,
        deltaY: 10,
        bubbles: true,
        cancelable: true,
      }),
    )
    expect(content.style.willChange).toBe('transform')
    await waitFor(() => expect(content.style.willChange).toBe(''))
  },
})

const dragRef: { current: InfiniteCanvasRef | null } = { current: null }

export const DragModeTogglesWillChange = meta.story({
  render: () => (
    <InfiniteCanvas ref={dragRef} center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { content } = getCanvasParts(canvasElement)
    await waitFor(() => expect(content.style.willChange).toBe(''))
    dragRef.current!.setDragModeEnabled(true)
    await waitFor(() => expect(content.style.willChange).toBe('transform'))
    dragRef.current!.setDragModeEnabled(false)
    await waitFor(() => expect(content.style.willChange).toBe(''))
  },
})

export const AnimationTogglesWillChange = meta.story({
  render: () => (
    <InfiniteCanvas center>
      <ZoomInButton />
    </InfiniteCanvas>
  ),
  play: async ({ canvasElement }) => {
    const { content } = getCanvasParts(canvasElement)
    await waitFor(() => expect(content.style.willChange).toBe(''))
    await userEvent.click(
      await within(canvasElement).findByRole('button', { name: 'Zoom in' }),
    )
    await waitFor(() => expect(content.style.willChange).toBe('transform'))
    await waitFor(() => expect(content.style.willChange).toBe(''), {
      timeout: 2000,
    })
  },
})
