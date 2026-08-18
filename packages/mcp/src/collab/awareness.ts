import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { colorForUser } from '@rblocks/core/sync/awareness'

/** Narrowed from the shared wire type so it stays in step with what `computeRemoteParticipants` reads. */
export type AgentAwarenessUser = AwarenessUser & { kind: 'agent' }

/**
 * Colored from the client id, not the user id, so two agents acting for the
 * same user don't collapse into one avatar.
 */
export function agentAwarenessUser(options: {
  userName: string
  clientId: string
  clientName?: string | null
}): AgentAwarenessUser {
  const via = options.clientName?.trim()
  return {
    name: options.userName,
    color: colorForUser(options.clientId),
    kind: 'agent',
    ...(via ? { via } : {}),
  }
}
