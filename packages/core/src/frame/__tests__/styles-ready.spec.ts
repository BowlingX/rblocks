import { describe, expect, it } from 'vitest'

import { whenStylesReady } from '../styles-ready.js'

function createFakeLink({ sheet = false, disabled = false } = {}) {
  const listeners = new Map<string, Set<() => void>>()
  const link = {
    sheet: sheet ? {} : null,
    disabled,
    addEventListener(
      type: string,
      cb: () => void,
      opts?: { once?: boolean; signal?: AbortSignal },
    ) {
      const set = listeners.get(type) ?? new Set<() => void>()
      const wrapped = () => {
        if (opts?.once) set.delete(wrapped)
        cb()
      }
      set.add(wrapped)
      listeners.set(type, set)
      opts?.signal?.addEventListener('abort', () => set.delete(wrapped))
    },
  }
  const dispatch = (type: string) => {
    for (const cb of listeners.get(type) ?? []) cb()
  }
  return {
    link,
    dispatchLoad: () => dispatch('load'),
    dispatchError: () => dispatch('error'),
  }
}

function createFakeDocument(links: ReturnType<typeof createFakeLink>[]) {
  return {
    querySelectorAll: () => links.map(({ link }) => link),
  } as unknown as Document
}

function trackSettled(promise: Promise<unknown>) {
  const state = { settled: false }
  void promise.then(() => {
    state.settled = true
  })
  return state
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('whenStylesReady', () => {
  it('resolves when the document has no stylesheet links', async () => {
    const doc = createFakeDocument([])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    await flush()

    expect(state.settled).toBe(true)
  })

  it('resolves when every link already has a sheet', async () => {
    const doc = createFakeDocument([
      createFakeLink({ sheet: true }),
      createFakeLink({ sheet: true }),
    ])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    await flush()

    expect(state.settled).toBe(true)
  })

  it('stays pending until a sheetless link fires load', async () => {
    const pending = createFakeLink()
    const doc = createFakeDocument([pending])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    await flush()
    expect(state.settled).toBe(false)

    pending.dispatchLoad()
    await flush()
    expect(state.settled).toBe(true)
  })

  it('resolves when a link fires error', async () => {
    const failing = createFakeLink()
    const doc = createFakeDocument([failing])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    failing.dispatchError()
    await flush()

    expect(state.settled).toBe(true)
  })

  it('waits for the pending link when others are already loaded', async () => {
    const loaded = createFakeLink({ sheet: true })
    const pending = createFakeLink()
    const doc = createFakeDocument([loaded, pending])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    await flush()
    expect(state.settled).toBe(false)

    pending.dispatchLoad()
    await flush()
    expect(state.settled).toBe(true)
  })

  it('does not resolve for a load dispatched after abort', async () => {
    const pending = createFakeLink()
    const doc = createFakeDocument([pending])
    const controller = new AbortController()

    const state = trackSettled(whenStylesReady(doc, controller.signal))
    controller.abort()
    pending.dispatchLoad()
    await flush()

    expect(state.settled).toBe(false)
  })

  it('resolves once the timeout elapses for a link that never settles', async () => {
    const stalled = createFakeLink()
    const doc = createFakeDocument([stalled])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal, 5),
    )
    await flush()
    expect(state.settled).toBe(false)

    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(state.settled).toBe(true)
  })

  it('stays pending past the timeout once aborted', async () => {
    const stalled = createFakeLink()
    const doc = createFakeDocument([stalled])
    const controller = new AbortController()

    const state = trackSettled(whenStylesReady(doc, controller.signal, 5))
    controller.abort()
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(state.settled).toBe(false)
  })

  it('ignores disabled links', async () => {
    const disabled = createFakeLink({ disabled: true })
    const doc = createFakeDocument([disabled])

    const state = trackSettled(
      whenStylesReady(doc, new AbortController().signal),
    )
    await flush()

    expect(state.settled).toBe(true)
  })
})
