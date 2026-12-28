import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  installAnimationFrames,
  runAnimationFrame,
} from '../__fixtures__/animation-frames.js'
import { notifySubscribers } from '../iframe-observer.js'
import { useAutoResize } from '../use-auto-resize.js'

const ID = 'frame'
const STEPS = 10

const pixels = (length = '') => Number(length.replace('px', ''))

/** Renders a frame whose content follows `layout`, which knows the frame's own height, and returns its height after each of `STEPS` layouts. */
function heights(
  layout: (step: number, frame: number) => { width: number; content: number },
) {
  const iframe = document.createElement('iframe')
  const container = document.createElement('div')
  document.body.append(iframe, container)
  let step = 0
  const current = () => layout(step, pixels(container.style.height))
  Object.defineProperty(iframe, 'clientWidth', {
    get: () => current().width,
  })
  const frameDocument = iframe.contentDocument!
  Object.defineProperty(frameDocument, 'URL', { value: 'about:srcdoc' })
  Object.defineProperty(frameDocument.body, 'scrollHeight', {
    get: () => current().content,
  })
  renderHook(() =>
    useAutoResize(ID, { current: iframe }, { current: container }, 768),
  )
  return Array.from({ length: STEPS }, () => {
    step += 1
    notifySubscribers(ID)
    runAnimationFrame()
    return container.style.height
  })
}

const content = (step: number) => 400 + step * 300
const contents = Array.from(
  { length: STEPS },
  (_, index) => `${content(index + 1)}px`,
)

beforeEach(() => {
  installAnimationFrames()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('useAutoResize', () => {
  it('follows content that wraps taller as the frame narrows', () => {
    expect(
      heights((step) => ({
        width: 1024 - step * 40,
        content: content(step),
      })),
    ).toEqual(contents)
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('grows no taller with each width where content follows the height of the frame', () => {
    const hero = (width: (step: number) => number) =>
      heights((step, frame) => ({ width: width(step), content: frame + 200 }))
    expect(new Set(hero((step) => 1024 - step))).toEqual(new Set(['968px']))
    const settled = hero(() => 1024).at(-1)
    const dragged = hero((step) => (step < 5 ? 1024 - step : 1000)).at(-1)
    expect(pixels(dragged)).toBeLessThanOrEqual(pixels(settled))
  })

  it('probes content that keeps growing at one width', () => {
    expect(
      heights((step) => ({ width: 1024, content: content(step) })),
    ).not.toEqual(contents)
  })
})
