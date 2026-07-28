import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { colorForUser } from '@rblocks/core/sync/awareness'

/**
 * Awareness identity for an agent. `kind` and `via` render as the editor's bot
 * badge; `name` stays the user's own name so the room shows who the agent is
 * acting for. Narrowed from the shared wire type, not restated, so this stays
 * in step with what `computeRemoteParticipants` reads on the other side.
 */
export type AgentAwarenessUser = AwarenessUser & { kind: 'agent' }

/**
 * Colored from the client id, not the user id, so two agents acting for the
 * same user don't collapse into one avatar — the editor dedupes participants
 * by name, color, kind and via together.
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
