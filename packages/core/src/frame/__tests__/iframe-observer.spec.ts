import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  installAnimationFrames,
  runAnimationFrame,
} from '../__fixtures__/animation-frames.js'
import {
  flushLayoutSync,
  notifySubscribers,
  startObserving,
  stopObserving,
  subscribe,
  unsubscribe,
} from '../iframe-observer.js'

const ID = 'frame'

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
  runAnimationFrame()
}

beforeEach(installAnimationFrames)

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
    expect(animated).toHaveBeenCalledExactlyOnceWith(false, true)
    expect(layout).not.toHaveBeenCalled()

    slide.style.transform = 'translateX(25px)'
    slide.append('Slide')
    await nextAnimationFrame()
    expect(animated).toHaveBeenLastCalledWith(true, false)
    expect(layout).toHaveBeenCalledExactlyOnceWith(true, false)

    layout.mockClear()
    notifySubscribers(ID)
    slide.style.transform = 'translateX(28px)'
    await nextAnimationFrame()
    expect(layout).toHaveBeenCalledExactlyOnceWith(false, false)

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
    expect(animated).toHaveBeenCalledExactlyOnceWith(false, true)
    unsubscribe(ID, animated)
  })

  it('runs every subscriber on a sync flush after attribute changes', async () => {
    const slide = mountFrame()
    const layout = vi.fn()
    const animated = vi.fn()
    subscribe(ID, layout)
    subscribe(ID, animated, { attributes: true })
    slide.style.opacity = '0.5'
    await Promise.resolve()
    flushLayoutSync(ID)
    expect(layout).toHaveBeenCalledExactlyOnceWith(true, false)
    expect(animated).toHaveBeenCalledExactlyOnceWith(true, false)
    unsubscribe(ID, layout)
    unsubscribe(ID, animated)
  })
})
