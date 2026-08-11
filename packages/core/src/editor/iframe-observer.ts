import { scheduleAfterDomUpdate } from './utils.js'

type LayoutChangeCallback = () => void
type LayoutPhase = 'size' | 'measure'

interface IframeObserverEntry {
  resizeObserver: ResizeObserver
  mutationObserver: MutationObserver
  sizeSubscribers: Set<LayoutChangeCallback>
  measureSubscribers: Set<LayoutChangeCallback>
  rafId: number | null
  syncFlushTime: CSSNumberish | null
}

const observers = new Map<string, IframeObserverEntry>()

function frameTime() {
  return document.timeline?.currentTime ?? null
}

function runSubscribers(entry: IframeObserverEntry) {
  // Size producers first, so measurers see the synced iframe box
  for (const cb of entry.sizeSubscribers) {
    cb()
  }
  for (const cb of entry.measureSubscribers) {
    cb()
  }
}

function notify(entry: IframeObserverEntry) {
  // rAF-debounced: coalesce multiple resize events into one notification per frame
  if (entry.rafId !== null) return
  // A sync flush already covered this frame's DOM (see flushLayoutSync)
  if (entry.syncFlushTime !== null && entry.syncFlushTime === frameTime()) {
    return
  }
  entry.rafId = requestAnimationFrame(() => {
    entry.rafId = null
    runSubscribers(entry)
  })
}

export function startObserving(iframeId: string, iframeEl: HTMLIFrameElement) {
  const iframeDoc = iframeEl.contentWindow?.document
  if (!iframeDoc?.body) return

  // Preserve subscribers across a restart (e.g. iframe reload)
  const existing = observers.get(iframeId)
  stopObservingInternal(iframeId)

  const entry: IframeObserverEntry = {
    resizeObserver: null as unknown as ResizeObserver,
    mutationObserver: null as unknown as MutationObserver,
    sizeSubscribers: existing?.sizeSubscribers ?? new Set(),
    measureSubscribers: existing?.measureSubscribers ?? new Set(),
    rafId: null,
    syncFlushTime: null,
  }

  const resizeObserver = new ResizeObserver(() => {
    notify(entry)
  })
  resizeObserver.observe(iframeDoc.body)
  entry.resizeObserver = resizeObserver

  // Content edits can reflow the document without resizing the body (e.g.
  // text wrapping inside a fixed-height section), so overlays also need to
  // re-measure on DOM mutations.
  const mutationObserver = new MutationObserver(() => {
    notify(entry)
  })
  mutationObserver.observe(iframeDoc.body, {
    subtree: true,
    childList: true,
    characterData: true,
  })
  entry.mutationObserver = mutationObserver

  observers.set(iframeId, entry)
}

function stopObservingInternal(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return

  entry.resizeObserver.disconnect()
  entry.mutationObserver.disconnect()
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
  }
  observers.delete(iframeId)
}

export function stopObserving(iframeId: string) {
  stopObservingInternal(iframeId)
}

/**
 * `size` subscribers sync the iframe's own box (e.g. auto-resize) and run
 * before `measure` subscribers, which read layout for overlays.
 */
export function subscribe(
  iframeId: string,
  callback: LayoutChangeCallback,
  phase: LayoutPhase = 'measure',
) {
  const entry = observers.get(iframeId)
  if (entry) {
    const subscribers =
      phase === 'size' ? entry.sizeSubscribers : entry.measureSubscribers
    subscribers.add(callback)
  }
}

export function unsubscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.sizeSubscribers.delete(callback)
    entry.measureSubscribers.delete(callback)
  }
}

export function notifySubscribers(iframeId: string) {
  const entry = observers.get(iframeId)
  if (entry) notify(entry)
}

/**
 * Notify layout subscribers after the next React commit — for code that just
 * wrote to the document and needs overlays to re-measure the resulting DOM.
 */
export function nudgeLayout(iframeId: string) {
  scheduleAfterDomUpdate(() => notifySubscribers(iframeId))
}

/**
 * Run layout subscribers immediately, cancelling any pending rAF-debounced
 * notification and suppressing redundant re-notification for the same frame
 * (e.g. the ResizeObserver echo of the write just measured). Callers that
 * need the resulting overlay state committed before paint wrap this in
 * flushSync — see commitCanvasWrite.
 */
export function flushLayoutSync(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
    entry.rafId = null
  }
  entry.syncFlushTime = frameTime()
  runSubscribers(entry)
}
