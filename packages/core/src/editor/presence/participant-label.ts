import type { IntlShape } from 'react-intl'

import { machineClientName } from '#ui/user-badge'

import type { RemoteParticipant } from './participants.js'

import { messages } from './presence-avatars.lang.js'

export function participantLabel(
  participant: Pick<RemoteParticipant, 'name' | 'kind' | 'via'>,
  intl: IntlShape,
) {
  const { name, kind, via } = participant
  if (kind === 'machine') {
    return machineClientName(intl, name)
  }
  if (kind !== 'agent') return name
  return via
    ? intl.formatMessage(messages.agentVia, { name, client: via })
    : intl.formatMessage(messages.agentUnnamed, { name })
}
