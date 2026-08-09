import type { HocuspocusProvider } from '@hocuspocus/provider'
import type { EditingPresence } from '@rblocks/core/sync/awareness'
import type * as Y from 'yjs'

import type { OpenRoom, RoomTarget } from './open-room.js'

import { CollabSessionError, openRoom } from './open-room.js'

const IDLE_MS = 15_000
const MAX_JOIN_ATTEMPTS = 2
const MAX_ROOMS = 16

/** A hold on a pooled room; disposing releases it, but the room stays open briefly after the last hold. */
interface RoomLease extends Disposable {
  provider: HocuspocusProvider
  editing: EditingPresence
}

export type RoomOpener = (target: RoomTarget) => Promise<OpenRoom>

interface PooledRoom {
  key: string
  open: Promise<OpenRoom>
  leases: number
  idle: NodeJS.Timeout | null
}

/** Token is part of the key — pooling by URL+variant alone would let one caller's connection serve another identity. */
function poolKey(target: RoomTarget): string {
  return [target.collabUrl, target.token, target.variantId].join(' ')
}

/**
 * `synced` and `isAuthenticated` both clear when the socket closes and only
 * get set again by a fresh handshake, so together they mean the connection is
 * still serving the room — not merely still holding the last document it received.
 */
function isLive(provider: HocuspocusProvider): boolean {
  return provider.synced && provider.isAuthenticated
}

function cancelIdle(entry: PooledRoom) {
  if (!entry.idle) return
  clearTimeout(entry.idle)
  entry.idle = null
}

function closeRoom(entry: PooledRoom) {
  entry.open.then((room) => room.close()).catch(() => {})
}

/**
 * Keeps a room open briefly after the last caller releases it, so a burst of
 * tool calls costs one join instead of flapping the agent's avatar in the
 * editor. Per-process cache only — safe across instances because Hocuspocus's
 * Redis extension shares rooms server-side regardless.
 */
export function createRoomPool(open: RoomOpener) {
  const rooms = new Map<string, PooledRoom>()

  // `create` is the sole writer; an entry no longer stored under its own key has been retired.
  function isRetired(entry: PooledRoom): boolean {
    return rooms.get(entry.key) !== entry
  }

  function retire(entry: PooledRoom) {
    if (!isRetired(entry)) rooms.delete(entry.key)
  }

  function release(entry: PooledRoom) {
    entry.leases -= 1
    if (entry.leases > 0) return
    cancelIdle(entry)
    if (isRetired(entry)) {
      closeRoom(entry)
      return
    }
    entry.idle = setTimeout(() => {
      retire(entry)
      closeRoom(entry)
    }, IDLE_MS)
    entry.idle.unref?.()
  }

  function leaseOf(entry: PooledRoom, room: OpenRoom): RoomLease {
    let released = false
    return {
      provider: room.provider,
      editing: room.editing,
      [Symbol.dispose]: () => {
        if (released) return
        released = true
        release(entry)
      },
    }
  }

  // Re-inserting moves the entry to the end of Map iteration order — what
  // makes the overflow scan below evict least-recently-used.
  function touch(key: string): PooledRoom | undefined {
    const entry = rooms.get(key)
    if (!entry) return undefined
    rooms.delete(key)
    rooms.set(key, entry)
    return entry
  }

  // Each entry holds a synced doc + open socket, so walking a whole tree would
  // otherwise accumulate one per document read. Never evicts a room still leased.
  function evictOverflow() {
    for (const entry of rooms.values()) {
      if (rooms.size < MAX_ROOMS) return
      if (entry.leases > 0) continue
      cancelIdle(entry)
      retire(entry)
      closeRoom(entry)
    }
  }

  // Published before the join settles, so concurrent callers await the same
  // connection instead of each opening (and orphaning) their own.
  function create(key: string, target: RoomTarget): PooledRoom {
    evictOverflow()
    const entry: PooledRoom = {
      key,
      open: open(target),
      leases: 0,
      idle: null,
    }
    rooms.set(key, entry)
    entry.open.catch(() => retire(entry))
    return entry
  }

  async function acquire(target: RoomTarget): Promise<RoomLease> {
    const key = poolKey(target)
    for (let attempt = 0; attempt < MAX_JOIN_ATTEMPTS; attempt += 1) {
      const entry = touch(key) ?? create(key, target)
      cancelIdle(entry)
      entry.leases += 1

      let room: OpenRoom
      try {
        // Sequential by nature — each attempt waits for the previous one to die first.
        // oxlint-disable-next-line no-await-in-loop
        room = await entry.open
      } catch (error) {
        release(entry)
        throw error
      }
      if (isLive(room.provider)) return leaseOf(entry, room)

      // Socket dropped while idle — handing this provider back would serve
      // stale state as live, and write edits into a connection nobody reads.
      retire(entry)
      release(entry)
    }
    throw new CollabSessionError(
      'Lost the connection to the document room while joining it. Try again.',
    )
  }

  return { acquire }
}

const pool = createRoomPool(openRoom)

export interface DocumentRoomOptions extends RoomTarget {
  /** Refuse a room the server admitted read-only. Reading does not need it. */
  requireWritable?: boolean
}

/**
 * Runs `fn` against a document's synced Y.Doc — the live state, not the
 * debounced copy the database holds. The room connection is pooled, see
 * `createRoomPool`.
 */
export async function withDocumentRoom<T>(
  options: DocumentRoomOptions,
  fn: (doc: Y.Doc, editing: EditingPresence) => T | Promise<T>,
): Promise<T> {
  using lease = await pool.acquire(options)
  if (
    options.requireWritable &&
    lease.provider.authorizedScope === 'readonly'
  ) {
    throw new CollabSessionError(
      'The room accepted this token read-only. Editing needs the content:write scope and a role that grants it.',
    )
  }
  return await fn(lease.provider.document, lease.editing)
}
