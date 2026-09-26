import type { GraphQLClient } from '#graphql/client.js'

import { AgentIdentityQuery } from '#graphql/operations.js'

import type { AgentAwarenessUser } from './awareness.js'

import { agentAwarenessUser } from './awareness.js'

/** `name` is the user the agent acts for and `via` the OAuth client; a machine client shows under its own name. */
export async function agentIdentity(
  gql: GraphQLClient,
): Promise<AgentAwarenessUser> {
  const data = await gql(AgentIdentityQuery, {})
  return agentAwarenessUser({
    userName: data.currentUserName ?? 'Unknown user',
    clientId: data.currentClientId ?? 'unknown-client',
    clientName: data.currentClient?.name ?? null,
    machine: data.currentActorKind === 'machine',
  })
}
