import type { AwarenessUser } from '@rblocks/core/sync/awareness'

import { SESSION_COLOR } from '@rblocks/core/sync/awareness'

const AGENT_USER: AwarenessUser = {
  name: 'Roxy',
  color: '#2B4BFF',
  kind: 'agent',
  via: 'agent',
}

const HUMAN_USER: AwarenessUser = { name: 'David', color: '#566800' }

export const VISITOR_USER: AwarenessUser = { name: 'You', color: SESSION_COLOR }

export const AGENT_ID = 'agent'
export const HUMAN_ID = 'human'

export const demoParticipants = [
  { id: AGENT_ID, user: AGENT_USER },
  { id: HUMAN_ID, user: HUMAN_USER },
]
