'use client'

import { createContext, type ReactNode, use, useCallback, useMemo } from 'react'

import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import {
  reconcileWith,
  useAwarenessSnapshot,
} from '@rblocks/core/internal/editor/presence/use-awareness-snapshot.js'
import { PresenceAvatarBase } from '@rblocks/core/internal/sync/presence-avatar-base.js'
import { useOptionalHocuspocusProvider } from '@rblocks/core/sync'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { isEqual } from 'es-toolkit'

import type { PresenceUser } from '#protocol'

import { useReportedValue } from '#bridge'

import { presenceUsers } from './presence-users.js'

const NO_USERS: PresenceUser[] = []

const reconcileUsers = reconcileWith<PresenceUser[]>(isEqual)

const RemoteUsersContext = createContext<readonly PresenceUser[]>(NO_USERS)

function useRoomUsers() {
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null
  const base = use(PresenceAvatarBase)
  const avatarBase = useMemo(
    () => base && new URL(base, window.location.href).href,
    [base],
  )
  const compute = useCallback(
    (source: PresenceAwareness) =>
      presenceUsers(source, EDITING_ROOT_DOC, avatarBase),
    [avatarBase],
  )
  return useAwarenessSnapshot(awareness, NO_USERS, compute, reconcileUsers)
}

/** The other users in the open room, as the nearest `RemotePresence` reports them. */
export function useRemoteUsers() {
  return use(RemoteUsersContext)
}

/**
 * Reports the other users in the open room and what they edit as
 * `presence.users`, and gives them to the surfaces inside. Renders inside
 * `BridgeSession`; without a room nobody else is there.
 */
export function RemotePresence({ children }: { children: ReactNode }) {
  const users = useRoomUsers()
  useReportedValue(
    'presence.users',
    useMemo(() => ({ users }), [users]),
  )
  return <RemoteUsersContext value={users}>{children}</RemoteUsersContext>
}
