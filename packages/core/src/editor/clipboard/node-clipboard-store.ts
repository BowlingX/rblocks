'use client'

import * as z from 'zod'
import { create } from 'zustand'

import { type NodeSnapshot } from '#cms'
import { decodeNodeSnapshotBase64 } from '#cms/document.js'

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

const clipboardChange = z.object({
  entry: z
    .object({
      label: z.string(),
      count: z.number(),
      cut: z.boolean(),
      snapshot: z.string(),
    })
    .nullable(),
  at: z.number(),
}) satisfies z.ZodType<ClipboardChange>

const isChange = (value: unknown): value is ClipboardChange =>
  clipboardChange.safeParse(value).success

function readChange() {
  try {
    return clipboardChange.parse(
      JSON.parse(sessionStorage.getItem(NODE_CLIPBOARD_CHANNEL) ?? 'null'),
    )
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

/** The entry's decoded snapshot, cached per entry; null when it is unreadable. */
export function clipboardSnapshot(entry: ClipboardEntry) {
  if (!snapshots.has(entry)) {
    snapshots.set(entry, decodeNodeSnapshotBase64(entry.snapshot))
  }
  return snapshots.get(entry) ?? null
}
