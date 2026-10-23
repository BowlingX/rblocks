import type { HocuspocusProvider } from '@hocuspocus/provider'
import type { EditingPresence } from '@rblocks/core/sync/awareness'
import type * as Y from 'yjs'

import type { OpenRoom, RoomTarget } from './open-room.js'

import { CollabSessionError, openRoom } from './open-room.js'

const IDLE_MS = 15_000
const MAX_JOIN_ATTEMPTS = 2
const MAX_ROOMS = 16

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

/**
 * Token is part of the key: pooling by URL+variant alone would let one
 * caller's connection serve another identity.
 */
function poolKey(target: RoomTarget): string {
  return [target.collabUrl, target.credential.token, target.variantId].join(' ')
}

/**
 * Both clear when the socket closes and only a fresh handshake sets them again,
 * so together they mean the connection still serves the room, not just holds a stale doc.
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
 * Keeps a room open briefly after the last release, so a burst of tool calls costs one
 * join instead of flapping the agent's avatar. Per-process only; Hocuspocus Redis shares rooms.
 */
export class RoomPool {
  readonly #rooms = new Map<string, PooledRoom>()
  readonly #open: RoomOpener

  constructor(open: RoomOpener) {
    this.#open = open
  }

  // `#create` is the sole writer; an entry no longer stored under its own key has been retired.
  #isRetired(entry: PooledRoom) {
    return this.#rooms.get(entry.key) !== entry
  }

  #retire(entry: PooledRoom) {
    if (!this.#isRetired(entry)) this.#rooms.delete(entry.key)
  }

  #release(entry: PooledRoom) {
    entry.leases -= 1
    if (entry.leases > 0) return
    cancelIdle(entry)
    if (this.#isRetired(entry)) {
      closeRoom(entry)
      return
    }
    entry.idle = setTimeout(() => {
      this.#retire(entry)
      closeRoom(entry)
    }, IDLE_MS)
    entry.idle.unref?.()
  }

  #leaseOf(entry: PooledRoom, room: OpenRoom): RoomLease {
    let released = false
    return {
      provider: room.provider,
      editing: room.editing,
      [Symbol.dispose]: () => {
        if (released) return
        released = true
        this.#release(entry)
      },
    }
  }

  // Re-inserting moves the entry to the end of Map iteration order, which is
  // what makes the overflow scan evict least-recently-used.
  #touch(key: string) {
    const entry = this.#rooms.get(key)
    if (!entry) return
    this.#rooms.delete(key)
    this.#rooms.set(key, entry)
    return entry
  }

  // Each entry holds a synced doc + open socket, so walking a whole tree would
  // otherwise accumulate one per document read. Never evicts a room still leased.
  #evictOverflow() {
    for (const entry of this.#rooms.values()) {
      if (this.#rooms.size < MAX_ROOMS) return
      if (entry.leases > 0) continue
      cancelIdle(entry)
      this.#retire(entry)
      closeRoom(entry)
    }
  }

  // Published before the join settles, so concurrent callers await the same
  // connection instead of each opening (and orphaning) their own.
  #create(key: string, target: RoomTarget) {
    this.#evictOverflow()
    const entry: PooledRoom = {
      key,
      open: this.#open(target),
      leases: 0,
      idle: null,
    }
    this.#rooms.set(key, entry)
    entry.open.catch(() => this.#retire(entry))
    return entry
  }

  async acquire(target: RoomTarget) {
    const key = poolKey(target)
    for (let attempt = 0; attempt < MAX_JOIN_ATTEMPTS; attempt += 1) {
      const entry = this.#touch(key) ?? this.#create(key, target)
      cancelIdle(entry)
      entry.leases += 1

      let room: OpenRoom
      try {
        // Sequential by nature: each attempt waits for the previous one to die first.
        // oxlint-disable-next-line no-await-in-loop
        room = await entry.open
      } catch (error) {
        this.#release(entry)
        throw error
      }
      if (isLive(room.provider)) return this.#leaseOf(entry, room)

      // Socket dropped while idle; handing this provider back would serve
      // stale state as live, and write edits into a connection nobody reads.
      this.#retire(entry)
      this.#release(entry)
    }
    throw new CollabSessionError(
      'Lost the connection to the document room while joining it. Try again.',
    )
  }
}

const pool = new RoomPool(openRoom)

export interface DocumentRoomOptions extends RoomTarget {
  /** Refuse a room the server admitted read-only. Reading does not need it. */
  requireWritable?: boolean
}

/**
 * Runs `fn` against the document's synced Y.Doc: the live state, not the
 * debounced copy the database holds.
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
