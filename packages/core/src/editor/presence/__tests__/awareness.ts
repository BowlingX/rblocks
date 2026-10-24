import { createVirtualAwareness } from '#editor/virtual-room/virtual-awareness.js'

/** A room seen from the own client `clientID`, holding the given peer states. */
export function awarenessOf(
  states: Iterable<readonly [number, Record<string, unknown>]>,
  clientID = 1,
) {
  const awareness = createVirtualAwareness(clientID)
  for (const [clientId, state] of states) {
    awareness.setRemoteState(clientId, state)
  }
  return awareness
}
