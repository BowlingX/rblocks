/** The awareness field that names the clients one person runs as one, such as the pages of one native editor. */
export const CLIENT_GROUP_FIELD = 'group'

interface LocalAwareness {
  clientID?: unknown
  getLocalState?: () => Record<string, unknown> | null
}

function groupOf(state: unknown) {
  const group = (state as Record<string, unknown> | null | undefined)?.[
    CLIENT_GROUP_FIELD
  ]
  return typeof group === 'string' && group !== '' ? group : null
}

/** Tells whether the awareness state of a client is the local client's own or that of a client in its group, as the local state names the group now. */
export function ownClients(awareness: LocalAwareness) {
  const group = groupOf(awareness.getLocalState?.())
  return (clientId: number, state: unknown) =>
    clientId === awareness.clientID ||
    (group !== null && groupOf(state) === group)
}
