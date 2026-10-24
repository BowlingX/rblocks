/** Upper bound for one peer's encoded awareness state; a full state with the maximum number of editing targets on uuid node ids stays far below it. */
export const MAX_AWARENESS_STATE_BYTES = 16 * 1024

/** Removes peer states above the size limit from an inbound update in place, so the rest of the update still applies and the connection stays open. Returns the dropped client ids. */
export function dropOversizedAwarenessStates(
  states: Map<number, Record<string, unknown>>,
) {
  const dropped: number[] = []
  for (const [clientId, state] of states) {
    if (Buffer.byteLength(JSON.stringify(state)) > MAX_AWARENESS_STATE_BYTES) {
      states.delete(clientId)
      dropped.push(clientId)
    }
  }
  return dropped
}
