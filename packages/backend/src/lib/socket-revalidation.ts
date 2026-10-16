import type { Actor } from './pg-actor.js'

const REVALIDATE_MS = 60_000
const CLOSED = 3

export interface WatchedSocket {
  readonly readyState: number
  close(code?: number, reason?: string): void
}

interface Watch {
  owner: Actor
  check: (fresh: boolean) => Promise<void>
}

const watched = new WeakSet<WatchedSocket>()
const watches = new Set<Watch>()

/**
 * A socket otherwise keeps the authorization of its handshake for as long as it
 * stays open. Closes it once the credential lapsed or lost a permission it was
 * opened with; the client reconnects with what it holds now. Checks every minute
 * and whenever `revalidateOwners` names its owner. A failed lookup keeps the
 * socket and retries on the next check. Watches each socket once.
 */
export function revalidateSocket(
  socket: WatchedSocket,
  granted: readonly string[],
  current: (fresh: boolean) => Promise<readonly string[] | null>,
  owner: Actor,
) {
  if (watched.has(socket)) return () => {}
  watched.add(socket)
  let checking = false
  let recheck = false

  async function allowed(fresh: boolean) {
    try {
      const now = await current(fresh)
      return now !== null && granted.every((p) => now.includes(p))
    } catch {
      return true
    }
  }

  async function check(fresh: boolean): Promise<void> {
    if (socket.readyState === CLOSED) return stop()
    if (checking) {
      recheck = true
      return
    }
    checking = true
    recheck = false
    const ok = await allowed(fresh)
    checking = false
    if (!ok) {
      stop()
      socket.close(4403, 'Authorization changed')
      return
    }
    if (recheck) await check(true)
  }

  const watch = { owner, check }
  const timer = setInterval(() => void check(false), REVALIDATE_MS)
  timer.unref()
  watches.add(watch)

  function stop() {
    clearInterval(timer)
    watches.delete(watch)
  }
  return stop
}

/** Re-checks at once, past the shared lookups, the sockets of a user, of a client, or of one user through one client. */
export function revalidateOwners({ userId, clientId }: Partial<Actor>) {
  for (const { owner, check } of watches) {
    if (userId && owner.userId !== userId) continue
    if (clientId && owner.clientId !== clientId) continue
    void check(true)
  }
}
