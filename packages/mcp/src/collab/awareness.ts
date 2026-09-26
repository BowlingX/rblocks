import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { colorForUser } from '@rblocks/core/sync/awareness'

/** Narrowed from the shared wire type so it stays in step with what `computeRemoteParticipants` reads. */
export type AgentAwarenessUser = AwarenessUser & { kind: 'agent' | 'machine' }

/**
 * Colored from the client id, not the user id, so two agents acting for the
 * same user don't collapse into one avatar. A machine client acts as itself and
 * carries no `via`.
 */
export function agentAwarenessUser(options: {
  userName: string
  clientId: string
  clientName?: string | null
  machine?: boolean
}): AgentAwarenessUser {
  const color = colorForUser(options.clientId)
  if (options.machine) {
    return { name: options.userName, color, kind: 'machine' }
  }
  const via = options.clientName?.trim()
  return {
    name: options.userName,
    color,
    kind: 'agent',
    ...(via ? { via } : {}),
  }
}
