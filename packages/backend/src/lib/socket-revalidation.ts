const REVALIDATE_MS = 60_000
const CLOSED = 3

export interface WatchedSocket {
  readonly readyState: number
  close(code?: number, reason?: string): void
}

const watched = new WeakSet<WatchedSocket>()

/**
 * A socket otherwise keeps the authorization of its handshake for as long as it
 * stays open. Closes it once the credential lapsed or lost a permission it was
 * opened with; the client reconnects with what it holds now. A failed lookup keeps the
 * socket and retries on the next tick. Watches each socket once.
 */
export function revalidateSocket(
  socket: WatchedSocket,
  granted: readonly string[],
  current: () => Promise<readonly string[] | null>,
) {
  if (watched.has(socket)) return () => {}
  watched.add(socket)
  let checking = false
  const timer = setInterval(async () => {
    if (socket.readyState === CLOSED) {
      clearInterval(timer)
      return
    }
    if (checking) return
    checking = true
    let now: readonly string[] | null
    try {
      now = await current()
    } catch {
      return
    } finally {
      checking = false
    }
    if (now && granted.every((permission) => now.includes(permission))) return
    clearInterval(timer)
    socket.close(4403, 'Authorization changed')
  }, REVALIDATE_MS)
  timer.unref()
  return () => clearInterval(timer)
}
