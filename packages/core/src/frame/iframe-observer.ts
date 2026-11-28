/** `attributesOnly` tells that only attributes changed, which only attribute subscribers hear of. */
type LayoutChangeCallback = (
  domChanged: boolean,
  attributesOnly: boolean,
) => void
type LayoutPhase = 'size' | 'measure'
type LayoutChange = 'layout' | 'dom' | 'attributes'

export interface LayoutSubscription {
  phase?: LayoutPhase
  /** Also runs after attribute changes, such as the inline styles a script animates; `domChanged` stays false for those. */
  attributes?: boolean
}

interface IframeObserverEntry {
  // Null while the entry only holds pending subscribers, before the frame's
  // document exists and `startObserving` attaches the observers.
  resizeObserver: ResizeObserver | null
  mutationObserver: MutationObserver | null
  body: HTMLElement | null
  sizeSubscribers: Set<LayoutChangeCallback>
  measureSubscribers: Set<LayoutChangeCallback>
  attributeSubscribers: Set<LayoutChangeCallback>
  rafId: number | null
  syncFlushTime: CSSNumberish | null
  domChanged: boolean
  attributesOnly: boolean
}

function createEntry(): IframeObserverEntry {
  return {
    resizeObserver: null,
    mutationObserver: null,
    body: null,
    sizeSubscribers: new Set(),
    measureSubscribers: new Set(),
    attributeSubscribers: new Set(),
    rafId: null,
    syncFlushTime: null,
    domChanged: false,
    attributesOnly: false,
  }
}

const observers = new Map<string, IframeObserverEntry>()

function frameTime() {
  return document.timeline?.currentTime ?? null
}

function runSubscribers(entry: IframeObserverEntry) {
  const { domChanged, attributesOnly, attributeSubscribers } = entry
  entry.domChanged = false
  entry.attributesOnly = false
  // Size producers first, so measurers see the synced iframe box
  for (const subscribers of [entry.sizeSubscribers, entry.measureSubscribers]) {
    for (const cb of subscribers) {
      if (!attributesOnly || attributeSubscribers.has(cb)) {
        cb(domChanged, attributesOnly)
      }
    }
  }
}

function notify(entry: IframeObserverEntry, change: LayoutChange = 'layout') {
  // A sync flush already covered this frame's DOM (see flushLayoutSync)
  if (entry.syncFlushTime !== null && entry.syncFlushTime === frameTime()) {
    return
  }
  entry.domChanged ||= change === 'dom'
  entry.attributesOnly =
    change === 'attributes' && (entry.rafId === null || entry.attributesOnly)
  // rAF-debounced: coalesce multiple resize events into one notification per frame
  if (entry.rafId !== null) return
  entry.rafId = requestAnimationFrame(() => {
    entry.rafId = null
    runSubscribers(entry)
  })
}

function observeMutations(entry: IframeObserverEntry) {
  if (!entry.mutationObserver || !entry.body) return
  entry.mutationObserver.observe(entry.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: entry.attributeSubscribers.size > 0,
  })
}

export function startObserving(iframeId: string, iframeEl: HTMLIFrameElement) {
  const iframeDoc = iframeEl.contentWindow?.document
  if (!iframeDoc?.body) return

  // Subscribers survive restarts (iframe reload) and may predate the
  // document entirely; only the observers are re-attached here.
  stopObservingInternal(iframeId)

  let entry = observers.get(iframeId)
  if (!entry) {
    entry = createEntry()
  }

  const resizeObserver = new ResizeObserver(() => {
    notify(entry)
  })
  resizeObserver.observe(iframeDoc.body)
  entry.resizeObserver = resizeObserver

  // Content edits can reflow the document without resizing the body, so
  // overlays also re-measure on DOM mutations.
  entry.mutationObserver = new MutationObserver((records) => {
    notify(
      entry,
      records.some(({ type }) => type !== 'attributes') ? 'dom' : 'attributes',
    )
  })
  entry.body = iframeDoc.body
  observeMutations(entry)

  observers.set(iframeId, entry)
}

function pruneEntry(iframeId: string, entry: IframeObserverEntry) {
  if (
    entry.resizeObserver === null &&
    entry.sizeSubscribers.size === 0 &&
    entry.measureSubscribers.size === 0
  ) {
    observers.delete(iframeId)
  }
}

function stopObservingInternal(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return

  entry.resizeObserver?.disconnect()
  entry.mutationObserver?.disconnect()
  entry.resizeObserver = null
  entry.mutationObserver = null
  entry.body = null
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
    entry.rafId = null
  }
  pruneEntry(iframeId, entry)
}

export function stopObserving(iframeId: string) {
  stopObservingInternal(iframeId)
}

/**
 * `size` subscribers sync the iframe's own box (e.g. auto-resize) and run
 * before `measure` subscribers, which read layout for overlays. Both learn
 * whether the frame's DOM changed since they last ran. The frame's attributes
 * are watched while any subscriber asks for them, and a change to attributes
 * alone runs only those subscribers.
 */
export function subscribe(
  iframeId: string,
  callback: LayoutChangeCallback,
  { phase = 'measure', attributes = false }: LayoutSubscription = {},
) {
  let entry = observers.get(iframeId)
  if (!entry) {
    entry = createEntry()
    observers.set(iframeId, entry)
  }
  const subscribers =
    phase === 'size' ? entry.sizeSubscribers : entry.measureSubscribers
  subscribers.add(callback)
  if (attributes && !entry.attributeSubscribers.has(callback)) {
    entry.attributeSubscribers.add(callback)
    if (entry.attributeSubscribers.size === 1) observeMutations(entry)
  }
}

export function unsubscribe(iframeId: string, callback: LayoutChangeCallback) {
  const entry = observers.get(iframeId)
  if (entry) {
    entry.sizeSubscribers.delete(callback)
    entry.measureSubscribers.delete(callback)
    if (
      entry.attributeSubscribers.delete(callback) &&
      entry.attributeSubscribers.size === 0
    ) {
      observeMutations(entry)
    }
    pruneEntry(iframeId, entry)
  }
}

export function notifySubscribers(iframeId: string) {
  const entry = observers.get(iframeId)
  if (entry) notify(entry)
}

/**
 * Notify layout subscribers after the next React commit, for code that just
 * wrote to the document and needs overlays to re-measure the resulting DOM.
 */
export function nudgeLayout(iframeId: string) {
  requestAnimationFrame(() => notifySubscribers(iframeId))
}

/**
 * Run layout subscribers immediately, cancelling the pending rAF notification
 * and suppressing the ResizeObserver echo of the write just measured. Callers
 * needing the overlay state before paint wrap this in flushSync (commitCanvasWrite).
 */
export function flushLayoutSync(iframeId: string) {
  const entry = observers.get(iframeId)
  if (!entry) return
  if (entry.rafId !== null) {
    cancelAnimationFrame(entry.rafId)
    entry.rafId = null
  }
  entry.syncFlushTime = frameTime()
  entry.domChanged = true
  entry.attributesOnly = false
  runSubscribers(entry)
}
