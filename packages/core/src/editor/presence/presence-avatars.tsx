'use client'

import { memo, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { useOptionalHocuspocusProvider } from '#sync'
import { AvatarStack } from '#ui/avatar-stack'

import type { PresenceAwareness } from './pointer-presence.js'

import { messages } from './presence-avatars.lang.js'
import { useRemoteParticipants } from './use-remote-participants.js'

const MAX_AVATARS = 3

export const PresenceAvatars = memo(function PresenceAvatars() {
  const intl = useIntl()
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null
  const participants = useRemoteParticipants(awareness)

  const items = useMemo(
    () =>
      participants.map((participant) => ({
        id: participant.clientId,
        name: participant.name,
        color: participant.color,
      })),
    [participants],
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
