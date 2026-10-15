const REVALIDATE_MS = 60_000
const CLOSED = 3

export interface WatchedSocket {
  readonly readyState: number
  close(code?: number, reason?: string): void
}

/**
 * A socket otherwise keeps the authorization of its handshake for as long as it
 * stays open. Closes it once the credential lapsed or lost a permission it was
 * opened with; the client reconnects with what it holds now.
 */
export function revalidateSocket(
  socket: WatchedSocket,
  granted: readonly string[],
  current: () => Promise<readonly string[] | null>,
) {
  const timer = setInterval(async () => {
    if (socket.readyState === CLOSED) {
      clearInterval(timer)
      return
    }
    const now = await current().catch(() => null)
    if (now && granted.every((permission) => now.includes(permission))) return
    clearInterval(timer)
    socket.close(4403, 'Authorization changed')
  }, REVALIDATE_MS)
  timer.unref()
  return () => clearInterval(timer)
}
