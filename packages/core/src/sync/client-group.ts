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

/** Whether the awareness state of `clientId` is the local client's own or that of a client in its group. */
export function isOwnClient(
  awareness: LocalAwareness,
  clientId: number,
  state: unknown,
) {
  if (clientId === awareness.clientID) return true
  const group = groupOf(awareness.getLocalState?.())
  return group !== null && groupOf(state) === group
}
