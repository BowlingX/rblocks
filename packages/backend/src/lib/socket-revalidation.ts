import {
  addToSetMap,
  removeFromSetMap,
} from '@rblocks/core/internal/utils/set-map.js'

const REVALIDATE_MS = 60_000
const CLOSED = 3

export interface WatchedSocket {
  readonly readyState: number
  close(code?: number, reason?: string): void
}

/** Whose credential keeps the socket open: the user it acts as and the OAuth client it came through. */
export interface SocketOwner {
  userId: string
  clientId: string | null
}

interface Watch {
  owner: SocketOwner
  check: () => Promise<void>
}

const watched = new WeakSet<WatchedSocket>()
const byUser = new Map<string, Set<Watch>>()
const byClient = new Map<string, Set<Watch>>()

function index(watch: Watch) {
  addToSetMap(byUser, watch.owner.userId, watch)
  if (watch.owner.clientId) addToSetMap(byClient, watch.owner.clientId, watch)
}

function unindex(watch: Watch) {
  removeFromSetMap(byUser, watch.owner.userId, watch)
  if (watch.owner.clientId) {
    removeFromSetMap(byClient, watch.owner.clientId, watch)
  }
}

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
  current: () => Promise<readonly string[] | null>,
  owner: SocketOwner,
) {
  if (watched.has(socket)) return () => {}
  watched.add(socket)
  let checking = false
  let recheck = false

  async function allowed() {
    try {
      const now = await current()
      return now !== null && granted.every((p) => now.includes(p))
    } catch {
      return true
    }
  }

  async function check(): Promise<void> {
    if (socket.readyState === CLOSED) return stop()
    if (checking) {
      recheck = true
      return
    }
    checking = true
    recheck = false
    const ok = await allowed()
    checking = false
    if (!ok) {
      stop()
      socket.close(4403, 'Authorization changed')
      return
    }
    if (recheck) await check()
  }

  const watch = { owner, check }
  const timer = setInterval(check, REVALIDATE_MS)
  timer.unref()
  index(watch)

  function stop() {
    clearInterval(timer)
    unindex(watch)
  }
  return stop
}

/** Re-checks at once the sockets of a user, of a client, or of one user through one client. */
export function revalidateOwners({
  userId,
  clientId,
}: {
  userId?: string | null
  clientId?: string | null
}) {
  const watches = userId
    ? byUser.get(userId)
    : clientId
      ? byClient.get(clientId)
      : undefined
  for (const watch of watches ?? []) {
    if (userId && clientId && watch.owner.clientId !== clientId) continue
    void watch.check()
  }
}
