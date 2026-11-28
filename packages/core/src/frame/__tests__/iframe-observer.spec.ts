import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  startObserving,
  stopObserving,
  subscribe,
  unsubscribe,
} from '../iframe-observer.js'

const ID = 'frame'
const frames = new Map<number, FrameRequestCallback>()
let nextFrame = 1

function mountFrame() {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const frameDocument = iframe.contentDocument!
  const slide = frameDocument.createElement('div')
  frameDocument.body.append(slide)
  startObserving(ID, iframe)
  return slide
}

async function nextAnimationFrame() {
  await Promise.resolve()
  const callbacks = [...frames.values()]
  frames.clear()
  for (const callback of callbacks) callback(0)
}

beforeEach(() => {
  frames.clear()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(nextFrame, callback)
    return nextFrame++
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
})

afterEach(() => {
  stopObserving(ID)
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

describe('iframe layout observer', () => {
  it('watches attributes only while a subscriber asks for them', async () => {
    const slide = mountFrame()
    const layout = vi.fn()
    subscribe(ID, layout)
    slide.style.transform = 'translateX(10px)'
    await nextAnimationFrame()
    expect(layout).not.toHaveBeenCalled()

    const animated = vi.fn()
    subscribe(ID, animated, { attributes: true })
    slide.style.transform = 'translateX(20px)'
    await nextAnimationFrame()
    expect(animated).toHaveBeenCalledExactlyOnceWith(false)
    expect(layout).toHaveBeenCalledExactlyOnceWith(false)

    slide.append('Slide')
    await nextAnimationFrame()
    expect(animated).toHaveBeenLastCalledWith(true)

    unsubscribe(ID, animated)
    layout.mockClear()
    slide.style.transform = 'translateX(30px)'
    await nextAnimationFrame()
    expect(layout).not.toHaveBeenCalled()
    unsubscribe(ID, layout)
  })

  it('watches attributes for a subscriber that came before the document', async () => {
    const animated = vi.fn()
    subscribe(ID, animated, { attributes: true })
    const slide = mountFrame()
    slide.className = 'active'
    await nextAnimationFrame()
    expect(animated).toHaveBeenCalledExactlyOnceWith(false)
    unsubscribe(ID, animated)
  })
})
