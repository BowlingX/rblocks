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

/**
 * Start observing layout changes inside an iframe via a ResizeObserver on
 * `document.body`. Since iframe content flows vertically, any node resize
 * that shifts layout will change the body dimensions.
 *
 * Safe to call multiple times for the same iframeId — previous observer is
 * cleaned up first (subscribers are preserved).
 */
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

/**
 * Internal cleanup that preserves subscribers map reference so callers can
 * hold onto it across re-starts.
 */
function stopObservingInternal(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return

  entry.resizeObserver.disconnect()
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
  }
  observers.delete(iframeId)
}

/**
 * Stop observing an iframe entirely — disconnects observer and clears
 * all subscribers.
 */
export function stopObserving(iframeId: string) {
  stopObservingInternal(iframeId)
}

/**
 * Register a callback to be notified whenever layout changes inside the
 * given iframe.
 */
export function subscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.subscribers.add(callback)
  }
}

/**
 * Unregister a previously registered callback.
 */
export function unsubscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.subscribers.delete(callback)
  }
}

/**
 * Force-broadcast to subscribers of an iframe outside the ResizeObserver
 * path — for cases where layout has changed without the body itself
 * resizing (canvas transform end, CRDT-driven node reorder). Coalesced
 * via the same rAF as the observer.
 */
export function notifySubscribers(iframeId: string) {
  const entry = observers.get(iframeId)
  if (entry) notify(entry)
}
