import type { onAwarenessUpdatePayload } from '@hocuspocus/server'

type AwarenessChange = Pick<
  onAwarenessUpdatePayload,
  'connection' | 'document' | 'updated'
>

/**
 * Gives each client id to the connection that last sent its state, so closing that connection withdraws the presence;
 * a state relayed from another instance leaves no local connection owning it. Hocuspocus assigns an id only on first sight.
 */
export function moveAwarenessOwnership({
  connection,
  document,
  updated,
}: AwarenessChange) {
  for (const clientId of updated) {
    for (const other of document.getConnections()) {
      document.getClients(other).delete(clientId)
    }
    if (connection) document.getClients(connection).add(clientId)
  }
}
