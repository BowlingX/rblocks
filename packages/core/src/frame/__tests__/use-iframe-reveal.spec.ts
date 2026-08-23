import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useIframeReveal } from '../use-iframe-reveal.js'

function createFakeIframe(scrollHeight: number, url = 'about:blank') {
  const body = { scrollHeight, childElementCount: 1 }
  const contentDocument = { body, URL: url }
  const loadListeners = new Set<() => void>()
  const iframe = {
    contentDocument,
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
    commit: () => {
      contentDocument.URL = 'about:srcdoc'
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

function renderReveal(loading = false, url?: string) {
  installRaf()
  const iframe = createFakeIframe(100, url)
  const { result } = renderHook(() =>
    useIframeReveal(iframe.ref, 'doc-1', loading),
  )
  return { iframe, result }
}

describe('useIframeReveal', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stays hidden until the srcdoc document commits', () => {
    const { result } = renderReveal()

    flushFrames(5)

    expect(result.current).toBe(false)
  })

  it('reveals once the content height settles after the commit', () => {
    const { iframe, result } = renderReveal()

    act(() => iframe.commit())

    flushFrames(2)
    expect(result.current).toBe(false)

    flushFrames(1)
    expect(result.current).toBe(true)
  })

  it('reveals when the document committed before the effect ran', () => {
    const { result } = renderReveal(false, 'about:srcdoc')

    flushFrames(3)

    expect(result.current).toBe(true)
  })

  it('waits for body content before settling', () => {
    const { iframe, result } = renderReveal()
    iframe.setChildElementCount(0)

    act(() => iframe.commit())
    flushFrames(5)
    expect(result.current).toBe(false)

    iframe.setChildElementCount(1)
    flushFrames(3)
    expect(result.current).toBe(true)
  })

  it('reveals via the safety cap when the height never settles', () => {
    const { iframe, result } = renderReveal()

    act(() => iframe.commit())

    for (let i = 1; i <= 61; i++) {
      iframe.setHeight(100 + i)
      flushFrames(1)
    }

    expect(result.current).toBe(true)
  })

  it('does not reveal while loading', () => {
    const { iframe, result } = renderReveal(true)

    act(() => iframe.commit())
    flushFrames(5)

    expect(result.current).toBe(false)
  })
})
