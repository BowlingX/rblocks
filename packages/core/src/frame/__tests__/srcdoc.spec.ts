import { describe, expect, it, vi } from 'vitest'

import { whenSrcdocCommitted } from '../srcdoc.js'

function createFakeIframe(url: string, body: object | null = null) {
  const contentDocument = { URL: url, body }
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
    iframe: iframe as unknown as HTMLIFrameElement,
    dispatchLoad: () => {
      for (const cb of loadListeners) cb()
    },
    setUrl: (next: string) => {
      contentDocument.URL = next
    },
  }
}

describe('whenSrcdocCommitted', () => {
  it('does not invoke the callback while the document is about:blank', () => {
    const { iframe, dispatchLoad } = createFakeIframe('about:blank')
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal)
    dispatchLoad()

    expect(callback).not.toHaveBeenCalled()
  })

  it('invokes the callback synchronously when the srcdoc document is already committed', () => {
    const { iframe } = createFakeIframe('about:srcdoc')
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal)

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('invokes the callback once the srcdoc document commits via load', () => {
    const { iframe, dispatchLoad, setUrl } = createFakeIframe('about:blank')
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal)
    expect(callback).not.toHaveBeenCalled()

    setUrl('about:srcdoc')
    dispatchLoad()

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('does not invoke the callback after abort', () => {
    const { iframe, dispatchLoad, setUrl } = createFakeIframe('about:blank')
    const controller = new AbortController()
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, controller.signal)
    controller.abort()
    setUrl('about:srcdoc')
    dispatchLoad()

    expect(callback).not.toHaveBeenCalled()
  })

  it('falls back to the committed document once the timeout elapses', async () => {
    const { iframe } = createFakeIframe('about:blank', {})
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal, 5)
    expect(callback).not.toHaveBeenCalled()

    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('does not fall back after abort', async () => {
    const { iframe } = createFakeIframe('about:blank', {})
    const controller = new AbortController()
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, controller.signal, 5)
    controller.abort()
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(callback).not.toHaveBeenCalled()
  })

  it('does not fall back once the document has committed', async () => {
    const { iframe } = createFakeIframe('about:srcdoc', {})
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal, 5)
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('invokes the callback again on a subsequent load', () => {
    const { iframe, dispatchLoad, setUrl } = createFakeIframe('about:blank')
    const callback = vi.fn()

    whenSrcdocCommitted(iframe, callback, new AbortController().signal)
    setUrl('about:srcdoc')
    dispatchLoad()
    dispatchLoad()

    expect(callback).toHaveBeenCalledTimes(2)
  })
})
