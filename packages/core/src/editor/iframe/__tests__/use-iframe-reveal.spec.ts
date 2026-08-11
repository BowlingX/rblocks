import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useIframeReveal } from '../use-iframe-reveal.js'

function createFakeIframe(scrollHeight: number) {
  const body = { scrollHeight, childElementCount: 1 }
  const loadListeners = new Set<() => void>()
  const iframe = {
    contentDocument: { body },
    addEventListener(
      type: string,
      cb: () => void,
      opts?: { signal?: AbortSignal },
    ) {
      if (type !== 'load') return
      loadListeners.add(cb)
      opts?.signal?.addEventListener('abort', () => loadListeners.delete(cb))
    },
  }
  return {
    ref: { current: iframe as unknown as HTMLIFrameElement },
    dispatchLoad: () => {
      for (const cb of loadListeners) cb()
    },
    setHeight: (height: number) => {
      body.scrollHeight = height
    },
    setChildElementCount: (count: number) => {
      body.childElementCount = count
    },
  }
}

const rafQueue = new Map<number, FrameRequestCallback>()
let nextRafId = 1

function installRaf() {
  rafQueue.clear()
  nextRafId = 1
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextRafId++
    rafQueue.set(id, cb)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    rafQueue.delete(id)
  })
}

function flushFrames(count: number) {
  for (let i = 0; i < count; i++) {
    const callbacks = [...rafQueue.values()]
    rafQueue.clear()
    act(() => {
      for (const cb of callbacks) cb(0)
    })
  }
}

function renderReveal(loading = false) {
  installRaf()
  const iframe = createFakeIframe(100)
  const { result } = renderHook(() =>
    useIframeReveal(iframe.ref, 'doc-1', loading),
  )
  return { iframe, result }
}

describe('useIframeReveal', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stays hidden until the iframe load event fires', () => {
    const { result } = renderReveal()

    flushFrames(5)

    expect(result.current).toBe(false)
  })

  it('reveals once the content height settles after load', () => {
    const { iframe, result } = renderReveal()

    act(() => iframe.dispatchLoad())

    flushFrames(2)
    expect(result.current).toBe(false)

    flushFrames(1)
    expect(result.current).toBe(true)
  })

  it('waits for body content before settling', () => {
    const { iframe, result } = renderReveal()
    iframe.setChildElementCount(0)

    act(() => iframe.dispatchLoad())
    flushFrames(5)
    expect(result.current).toBe(false)

    iframe.setChildElementCount(1)
    flushFrames(3)
    expect(result.current).toBe(true)
  })

  it('reveals via the safety cap when the height never settles', () => {
    const { iframe, result } = renderReveal()

    act(() => iframe.dispatchLoad())

    for (let i = 1; i <= 61; i++) {
      iframe.setHeight(100 + i)
      flushFrames(1)
    }

    expect(result.current).toBe(true)
  })

  it('does not reveal while loading', () => {
    const { iframe, result } = renderReveal(true)

    act(() => iframe.dispatchLoad())
    flushFrames(5)

    expect(result.current).toBe(false)
  })
})
