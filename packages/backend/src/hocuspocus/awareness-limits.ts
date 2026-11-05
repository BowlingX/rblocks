/** Upper bound for one peer's encoded awareness state; a full state with the maximum number of editing targets on uuid node ids stays far below it. */
export const MAX_AWARENESS_STATE_BYTES = 16 * 1024

/**
 * How many client ids unknown to the document one connection may introduce per document: its own, plus
 * echoes of peers that already left (the provider re-sends every change it sees).
 */
export const MAX_AWARENESS_CLIENTS_PER_CONNECTION = 8

type AwarenessStates = Map<number, Record<string, unknown>>

function dropStates(
  states: AwarenessStates,
  shouldDrop: (clientId: number, state: Record<string, unknown>) => boolean,
) {
  const dropped: number[] = []
  for (const [clientId, state] of states) {
    if (!shouldDrop(clientId, state)) continue
    states.delete(clientId)
    dropped.push(clientId)
  }
  return dropped
}

/** Removes peer states above the size limit from an inbound update in place, so the rest of the update still applies and the connection stays open. Returns the dropped client ids. */
export function dropOversizedAwarenessStates(states: AwarenessStates) {
  return dropStates(
    states,
    (_, state) =>
      Buffer.byteLength(JSON.stringify(state)) > MAX_AWARENESS_STATE_BYTES,
  )
}

interface ConnectionAwareness {
  introduced: Set<number>
  warned: boolean
}

export function connectionAwarenessLimits() {
  const connections = new WeakMap<object, ConnectionAwareness>()
  const connectionOf = (connection: object) => {
    const existing = connections.get(connection)
    if (existing) return existing
    const created = { introduced: new Set<number>(), warned: false }
    connections.set(connection, created)
    return created
  }

  return {
    /** Removes states of client ids the connection introduces beyond the limit in place, so one socket cannot flood every peer with presences. Returns the dropped client ids. */
    dropExcessClients(
      connection: object,
      states: AwarenessStates,
      isKnown: (clientId: number) => boolean,
    ) {
      const { introduced } = connectionOf(connection)
      return dropStates(states, (clientId) => {
        if (isKnown(clientId) || introduced.has(clientId)) return false
        if (introduced.size >= MAX_AWARENESS_CLIENTS_PER_CONNECTION) return true
        introduced.add(clientId)
        return false
      })
    },
    /** True only for the first drop on a connection, so a client resending a rejected state logs once instead of once per message. */
    isFirstDrop(connection: object) {
      const limits = connectionOf(connection)
      if (limits.warned) return false
      limits.warned = true
      return true
    },
  }
}
