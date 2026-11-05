import { afterEach, expect, it, vi } from 'vitest'

import { createCanvasStore, setPageScale } from './canvas-store.js'
import {
  cssPoint,
  pageScaleFor,
  viewportContent,
  viewRect,
} from './page-scale.js'
import { followCamera } from './use-page-scale.js'

const frames = [
  {
    id: 'page-1',
    role: 'primary',
    viewport: 'desktop',
    width: 1024,
    height: 768,
  },
] as const

afterEach(() => {
  vi.useRealTimers()
})

it('rounds the camera scale up to a power of two between 1/8 and 1', () => {
  expect([2, 1, 0.9, 0.5, 0.3, 0.25, 0.2, 0.05].map(pageScaleFor)).toEqual([
    1, 1, 1, 0.5, 0.5, 0.25, 0.25, 0.125,
  ])
})

it('turns CSS pixels into web view coordinates and back', () => {
  expect(viewRect({ x: 40, y: 8, width: 100, height: 20 }, 0.25)).toEqual({
    x: 10,
    y: 2,
    width: 25,
    height: 5,
  })
  expect(cssPoint({ x: 10, y: 2 }, 0.25)).toEqual({ x: 40, y: 8 })
})

it("scales the viewport, keeping what else the page's viewport sets", () => {
  expect(
    viewportContent(
      'width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1',
      0.5,
    ),
  ).toBe(
    'width=device-width, initial-scale=0.5, minimum-scale=0.5, maximum-scale=0.5, user-scalable=no, viewport-fit=cover',
  )
})

it('keeps the camera when the page scale changes', () => {
  const store = createCanvasStore(frames)
  store.setState({ transform: { x: -20, y: 10, scale: 0.3 } })
  setPageScale(store, 0.5)
  expect(store.getState()).toMatchObject({
    pageScale: 0.5,
    transform: { x: -40, y: 20, scale: 0.6 },
  })
})

it('lowers the page scale within the task the camera zoomed out in and raises it once the camera rests', async () => {
  vi.useFakeTimers()
  const store = createCanvasStore(frames)
  const scaled = vi.fn()
  const stop = followCamera(store, scaled)
  store.setState({ transform: { x: 0, y: 0, scale: 0.2 } })
  await Promise.resolve()
  expect(store.getState().pageScale).toBe(0.25)
  expect(scaled).toHaveBeenLastCalledWith(0.25)
  expect(store.getState().transform.scale).toBe(0.8)

  store.setState({ transform: { x: 0, y: 0, scale: 4 } })
  await Promise.resolve()
  vi.advanceTimersByTime(299)
  expect(store.getState().pageScale).toBe(0.25)
  vi.advanceTimersByTime(1)
  expect(store.getState().pageScale).toBe(1)
  expect(scaled).toHaveBeenLastCalledWith(1)

  stop()
  store.setState({ transform: { x: 0, y: 0, scale: 0.1 } })
  await Promise.resolve()
  vi.runAllTimers()
  expect(store.getState().pageScale).toBe(1)
})
