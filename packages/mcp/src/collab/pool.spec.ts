import type { HocuspocusProvider } from '@hocuspocus/provider'
import type { EditingPresence } from '@rblocks/core/sync/awareness'

import { describe, expect, it, vi } from 'vitest'

import type { OpenRoom, RoomTarget } from './open-room.js'
import type { RoomOpener } from './pool.js'

import { createRoomPool } from './pool.js'

interface FakeRoom extends OpenRoom {
  closed: boolean
  drop: () => void
}

function fakeEditing(): EditingPresence {
  return {
    hold: () => ({ extend: () => {}, settle: () => {} }),
    dispose: () => {},
  }
}

function fakeRoom(): FakeRoom {
  const provider = {
    synced: true,
    isAuthenticated: true,
  } as unknown as HocuspocusProvider
  const room: FakeRoom = {
    provider,
    editing: fakeEditing(),
    closed: false,
    close: () => {
      room.closed = true
    },
    drop: () => {
      const mutable = provider as { synced: boolean; isAuthenticated: boolean }
      mutable.synced = false
      mutable.isAuthenticated = false
    },
  }
  return room
}

const options: RoomTarget = {
  collabUrl: 'ws://collab',
  token: 'token',
  variantId: 'variant',
  user: () => Promise.resolve({ name: 'Agent', color: '#000', kind: 'agent' }),
}

function poolOf(rooms: FakeRoom[], opener?: RoomOpener) {
  const open = vi.fn<RoomOpener>(
    opener ?? (() => Promise.resolve(rooms.shift() ?? fakeRoom())),
  )
  return { pool: createRoomPool(open), open }
}

describe('createRoomPool', () => {
  it('reuses one connection for sequential callers', async () => {
    const { pool, open } = poolOf([])
    const first = await pool.acquire(options)
    first[Symbol.dispose]()
    const second = await pool.acquire(options)
    second[Symbol.dispose]()

    expect(open).toHaveBeenCalledTimes(1)
    expect(second.provider).toBe(first.provider)
  })

  it("exposes the room's editing presence on the lease", async () => {
    const room = fakeRoom()
    const { pool } = poolOf([room])
    const lease = await pool.acquire(options)

    expect(lease.editing).toBe(room.editing)
    lease[Symbol.dispose]()
  })

  it('shares one join between callers that overlap it', async () => {
    // The entry must be published before the join settles: otherwise two
    // calls on the same document both open a socket, and the map keeps only
    // the second — leaking the first with no lease to close it.
    const room = fakeRoom()
    const { pool, open } = poolOf(
      [],
      () => new Promise((resolve) => setTimeout(() => resolve(room), 5)),
    )
    const [a, b] = await Promise.all([
      pool.acquire(options),
      pool.acquire(options),
    ])

    expect(open).toHaveBeenCalledTimes(1)
    expect(a.provider).toBe(b.provider)
    a[Symbol.dispose]()
    b[Symbol.dispose]()
    expect(room.closed).toBe(false)
  })

  it('keys rooms by identity, never sharing across tokens', async () => {
    const { pool, open } = poolOf([])
    await pool.acquire(options)
    await pool.acquire({ ...options, token: 'other' })
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('replaces a pooled room whose socket dropped while it sat idle', async () => {
    // Reusing it would serve whatever the document last received as if it were
    // the room's live state, and write edits into a connection nobody reads.
    const stale = fakeRoom()
    const fresh = fakeRoom()
    const { pool, open } = poolOf([stale, fresh])

    const first = await pool.acquire(options)
    first[Symbol.dispose]()
    stale.drop()

    const second = await pool.acquire(options)
    expect(open).toHaveBeenCalledTimes(2)
    expect(second.provider).toBe(fresh.provider)
    expect(stale.closed).toBe(true)
  })

  it('gives up rather than looping when every join comes back dead', async () => {
    const { pool, open } = poolOf([], () => {
      const room = fakeRoom()
      room.drop()
      return Promise.resolve(room)
    })
    await expect(pool.acquire(options)).rejects.toThrow('Lost the connection')
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('does not keep a failed join in the pool', async () => {
    let attempt = 0
    const { pool, open } = poolOf([], () => {
      attempt += 1
      return attempt === 1
        ? Promise.reject(new Error('unauthorized'))
        : Promise.resolve(fakeRoom())
    })

    await expect(pool.acquire(options)).rejects.toThrow('unauthorized')
    await expect(pool.acquire(options)).resolves.toBeDefined()
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('closes the room once, however often a lease is disposed', async () => {
    vi.useFakeTimers()
    try {
      const room = fakeRoom()
      const { pool } = poolOf([room])
      const lease = await pool.acquire(options)
      lease[Symbol.dispose]()
      lease[Symbol.dispose]()

      expect(room.closed).toBe(false)
      await vi.advanceTimersByTimeAsync(20_000)
      expect(room.closed).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the room open while any lease is still held', async () => {
    vi.useFakeTimers()
    try {
      const room = fakeRoom()
      const { pool } = poolOf([room])
      const held = await pool.acquire(options)
      const other = await pool.acquire(options)
      other[Symbol.dispose]()

      await vi.advanceTimersByTimeAsync(20_000)
      expect(room.closed).toBe(false)

      held[Symbol.dispose]()
      await vi.advanceTimersByTimeAsync(20_000)
      expect(room.closed).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('drops the least recently used idle room instead of growing without bound', async () => {
    // An agent walking a tree would otherwise hold a synced document and an
    // open socket per document it touched.
    const created: FakeRoom[] = []
    const { pool } = poolOf([], () => {
      const room = fakeRoom()
      created.push(room)
      return Promise.resolve(room)
    })
    const variants = Array.from(
      { length: 16 },
      (_, index) => `variant-${index}`,
    )

    const leases = await Promise.all(
      variants.map((variantId) => pool.acquire({ ...options, variantId })),
    )
    for (const lease of leases) lease[Symbol.dispose]()

    const revisit = await pool.acquire({ ...options, variantId: variants[0]! })
    revisit[Symbol.dispose]()

    const overflow = await pool.acquire({ ...options, variantId: 'variant-16' })
    expect(created).toHaveLength(17)
    expect(created[1]!.closed).toBe(true)
    expect(created[0]!.closed).toBe(false)
    expect(created[2]!.closed).toBe(false)
    overflow[Symbol.dispose]()
  })

  it('never evicts a room a caller still holds', async () => {
    const created: FakeRoom[] = []
    const { pool } = poolOf([], () => {
      const room = fakeRoom()
      created.push(room)
      return Promise.resolve(room)
    })
    const variants = Array.from(
      { length: 16 },
      (_, index) => `variant-${index}`,
    )

    const leases = await Promise.all(
      variants.map((variantId) => pool.acquire({ ...options, variantId })),
    )
    const overflow = await pool.acquire({ ...options, variantId: 'variant-16' })

    expect(created).toHaveLength(17)
    expect(created.every((room) => !room.closed)).toBe(true)
    for (const lease of leases) lease[Symbol.dispose]()
    overflow[Symbol.dispose]()
  })
})
