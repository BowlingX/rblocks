import { scheduleAfterDomUpdate } from './utils.js'

type LayoutChangeCallback = () => void

interface IframeObserverEntry {
  resizeObserver: ResizeObserver
  subscribers: Set<LayoutChangeCallback>
  rafId: number | null
}

const observers = new Map<string, IframeObserverEntry>()

function notify(entry: IframeObserverEntry) {
  // Debounce via requestAnimationFrame — coalesce multiple resize events
  // into a single notification per frame
  if (entry.rafId !== null) return
  entry.rafId = requestAnimationFrame(() => {
    entry.rafId = null
    for (const cb of entry.subscribers) {
      cb()
    }
  })
}

export function startObserving(iframeId: string, iframeEl: HTMLIFrameElement) {
  const iframeDoc = iframeEl.contentWindow?.document
  if (!iframeDoc?.body) return

  // Preserve existing subscribers when re-starting (e.g. after iframe reload)
  const existingSubscribers = observers.get(iframeId)?.subscribers
  stopObservingInternal(iframeId)

  const entry: IframeObserverEntry = {
    resizeObserver: null as unknown as ResizeObserver,
    subscribers: existingSubscribers ?? new Set(),
    rafId: null,
  }

  const resizeObserver = new ResizeObserver(() => {
    notify(entry)
  })
  resizeObserver.observe(iframeDoc.body)
  entry.resizeObserver = resizeObserver

  observers.set(iframeId, entry)
}

function stopObservingInternal(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return

  entry.resizeObserver.disconnect()
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
  }
  observers.delete(iframeId)
}

export function stopObserving(iframeId: string) {
  stopObservingInternal(iframeId)
}

export function subscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.subscribers.add(callback)
  }
}

export function unsubscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.subscribers.delete(callback)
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
