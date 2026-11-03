'use client'

import { createContext, type ReactNode, use, useCallback, useMemo } from 'react'

import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import type { RemoteEditingTarget } from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'

import { NO_EDITING_TARGETS } from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'
import { useRemoteEditing } from '@rblocks/core/internal/editor/presence/remote-editing/use-remote-editing.js'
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

const RemoteEditingContext =
  createContext<readonly RemoteEditingTarget[]>(NO_EDITING_TARGETS)

function useRoomAwareness() {
  const provider = useOptionalHocuspocusProvider()
  return (provider?.awareness ?? null) as PresenceAwareness | null
}

function useRoomUsers(awareness: PresenceAwareness | null) {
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

/** What the others in the open room edit, one target per claimed node or field as the web editor marks them. */
export function useRemoteEditingTargets() {
  return use(RemoteEditingContext)
}

/**
 * Reports the other users in the open room and what they edit as
 * `presence.users`, and gives what they edit to the surfaces inside. Renders inside
 * `BridgeSession`; without a room nobody else is there.
 */
export function RemotePresence({ children }: { children: ReactNode }) {
  const awareness = useRoomAwareness()
  const users = useRoomUsers(awareness)
  const targets = useRemoteEditing(awareness, EDITING_ROOT_DOC)
  useReportedValue(
    'presence.users',
    useMemo(() => ({ users }), [users]),
  )
  return <RemoteEditingContext value={targets}>{children}</RemoteEditingContext>
}
