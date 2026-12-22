import * as Y from 'yjs'

/** A connection brings its own client id, plus those of peers whose edits this server has not seen yet. */
export const MAX_NEW_CLIENTS_PER_CONNECTION = 256

const SYNC_STEP_1 = 0

/**
 * Bounds what applying a client's updates can cost: Yjs orders clients that insert at the
 * same position pairwise, and reserves memory for as many structs as an update claims to hold.
 */
export function connectionUpdateLimits() {
  const introduced = new WeakMap<object, Set<number>>()

  return {
    /** Throws for an update that is malformed or brings more unknown client ids than one connection may. */
    assertAcceptable(
      connection: object,
      document: Y.Doc,
      { type, payload }: { type: number; payload: Uint8Array },
    ) {
      if (type === SYNC_STEP_1) return
      const clients = introduced.get(connection) ?? new Set<number>()
      introduced.set(connection, clients)
      for (const client of Y.parseUpdateMeta(payload).to.keys()) {
        if (document.store.clients.has(client)) continue
        clients.add(client)
        if (clients.size > MAX_NEW_CLIENTS_PER_CONNECTION) {
          throw new Error('Too many new client ids on this connection')
        }
      }
    },
  }
}
