import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { SESSION_COLOR } from '@rblocks/core/sync/awareness'

const AGENT_USER: AwarenessUser = {
  name: 'Ada',
  color: '#7c3aed',
  kind: 'agent',
  via: 'rblocks',
}

const HUMAN_USER: AwarenessUser = { name: 'Mara', color: '#0369a1' }

export const VISITOR_USER: AwarenessUser = { name: 'You', color: SESSION_COLOR }

export const AGENT_ID = 'agent'
export const HUMAN_ID = 'human'

export const demoParticipants = [
  { id: AGENT_ID, user: AGENT_USER },
  { id: HUMAN_ID, user: HUMAN_USER },
]
