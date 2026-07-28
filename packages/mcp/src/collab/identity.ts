import type { GraphQLClient } from '../graphql/client.js'
import type { AgentAwarenessUser } from './awareness.js'

import { AgentIdentityQuery } from '../graphql/operations.js'
import { agentAwarenessUser } from './awareness.js'

/**
 * Presence identity. `name` is the user's own, so the room shows who the agent
 * acts for; `via` is the OAuth client, which the editor renders as a
 * subordinate label beside a bot badge.
 */
export async function agentIdentity(
  gql: GraphQLClient,
): Promise<AgentAwarenessUser> {
  const data = await gql(AgentIdentityQuery, {})
  return agentAwarenessUser({
    userName: data.currentUserName ?? 'Unknown user',
    clientId: data.currentClientId ?? 'unknown-client',
    clientName: data.currentClient?.name ?? null,
  })
}
