'use client'

import { create } from 'zustand'

import { type NodeSnapshot, decodeNodeSnapshot, decodeUpdateBase64 } from '#cms'

/** Channel name and session storage key of the node clipboard. */
export const NODE_CLIPBOARD_CHANNEL = 'rblocks:node-clipboard'

/** A copied or cut node, shared by all documents and open tabs. */
export interface ClipboardEntry {
  /** Outline label of the copied node */
  label: string
  /** Components in the copied subtree, the node itself included */
  count: number
  cut: boolean
  /** Base64 node snapshot, see `PageDocument.copyNode` */
  snapshot: string
}

interface ClipboardChange {
  entry: ClipboardEntry | null
  at: number
}

type ClipboardMessage =
  | { type: 'request'; at: number }
  | ({ type: 'change' } & ClipboardChange)

function isChange(value: unknown): value is ClipboardChange {
  const change = value as Partial<ClipboardChange> | null
  const entry = change?.entry
  return (
    typeof change?.at === 'number' &&
    (entry === null ||
      (typeof entry?.label === 'string' && typeof entry.snapshot === 'string'))
  )
}

function readChange() {
  try {
    const stored: unknown = JSON.parse(
      sessionStorage.getItem(NODE_CLIPBOARD_CHANNEL) ?? 'null',
    )
    return isChange(stored) ? stored : null
  } catch {
    return null
  }
}

function writeChange(change: ClipboardChange) {
  try {
    sessionStorage.removeItem(NODE_CLIPBOARD_CHANNEL)
    if (change.entry) {
      sessionStorage.setItem(NODE_CLIPBOARD_CHANNEL, JSON.stringify(change))
    }
    return true
  } catch {
    return false
  }
}

interface NodeClipboardState extends ClipboardChange {
  /** False when this tab could not keep `entry` for a reload */
  persisted: boolean
  put(entry: ClipboardEntry): void
  clear(): void
}

let channel: BroadcastChannel | null = null

function send(message: ClipboardMessage) {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel has no target origin
  channel?.postMessage(message)
}

function apply(change: ClipboardChange) {
  useNodeClipboardStore.setState({ ...change, persisted: writeChange(change) })
}

function publish(entry: ClipboardEntry | null) {
  const change = { entry, at: Date.now() }
  apply(change)
  send({ type: 'change', ...change })
}

export const useNodeClipboardStore = create<NodeClipboardState>(() => ({
  entry: null,
  at: 0,
  persisted: true,
  ...(typeof window === 'undefined' ? null : readChange()),
  put: publish,
  clear: () => publish(null),
}))

function receive({ data }: MessageEvent<ClipboardMessage>) {
  const { entry, at } = useNodeClipboardStore.getState()
  if (data.type === 'request') {
    if (at > data.at) send({ type: 'change', entry, at })
  } else if (data.at > at && isChange(data)) {
    apply({ entry: data.entry, at: data.at })
  }
}

if (typeof window !== 'undefined') {
  channel = new BroadcastChannel(NODE_CLIPBOARD_CHANNEL)
  channel.addEventListener('message', receive)
  send({ type: 'request', at: useNodeClipboardStore.getState().at })
}

const snapshots = new WeakMap<ClipboardEntry, NodeSnapshot | null>()

function decode(entry: ClipboardEntry) {
  try {
    return decodeNodeSnapshot(decodeUpdateBase64(entry.snapshot))
  } catch {
    return null
  }
}

/** The entry's decoded snapshot, cached per entry; null when it is unreadable. */
export function clipboardSnapshot(entry: ClipboardEntry) {
  if (!snapshots.has(entry)) snapshots.set(entry, decode(entry))
  return snapshots.get(entry) ?? null
}
