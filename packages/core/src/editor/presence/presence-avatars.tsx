'use client'

import { memo, useMemo } from 'react'

import { Bot } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import { useOptionalHocuspocusProvider } from '#sync'
import { AvatarStack } from '#ui/avatar-stack'

import type { RemoteParticipant } from './participants.js'
import type { PresenceAwareness } from './pointer-presence.js'

import { messages } from './presence-avatars.lang.js'
import { useRemoteParticipants } from './use-remote-participants.js'

const MAX_AVATARS = 3

const AGENT_BADGE = <Bot aria-hidden="true" />

function participantLabel(
  participant: RemoteParticipant,
  intl: IntlShape,
): string {
  if (participant.kind !== 'agent') return participant.name
  if (!participant.via) {
    return intl.formatMessage(messages.agentUnnamed, {
      name: participant.name,
    })
  }
  return intl.formatMessage(messages.agentVia, {
    name: participant.name,
    client: participant.via,
  })
}

export const PresenceAvatars = memo(function PresenceAvatars() {
  const intl = useIntl()
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null
  const participants = useRemoteParticipants(awareness)

  const items = useMemo(
    () =>
      participants.map((participant) => ({
        id: participant.clientId,
        name: participantLabel(participant, intl),
        color: participant.color,
        ...(participant.kind === 'agent' ? { badge: AGENT_BADGE } : {}),
      })),
    [participants, intl],
  )

  if (items.length === 0) return null

  return (
    <AvatarStack
      items={items}
      max={MAX_AVATARS}
      label={intl.formatMessage(messages.collaborators)}
    />
  )
})
