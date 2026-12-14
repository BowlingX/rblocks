'use client'

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
} from 'react'

import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import type { RemoteEditingTarget } from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'

import { NO_EDITING_TARGETS } from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'
import { useHeldEditingTargets } from '@rblocks/core/internal/editor/presence/remote-editing/use-held-editing-targets.js'
import { useRemoteEditing } from '@rblocks/core/internal/editor/presence/remote-editing/use-remote-editing.js'
import {
  reconcileWith,
  useAwarenessSnapshot,
} from '@rblocks/core/internal/editor/presence/use-awareness-snapshot.js'
import { PresenceAvatarBase } from '@rblocks/core/internal/sync/presence-avatar-base.js'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { isEqual } from 'es-toolkit'

import type { PresenceUser } from '#protocol'

import { useNativeCapability, useReportedValue } from '#bridge'

import { nameClientGroup } from './client-group.js'
import { presenceUsers } from './presence-users.js'
import { useRoomAwareness } from './room-awareness.js'

const NO_USERS: PresenceUser[] = []

const reconcileUsers = reconcileWith<PresenceUser[]>(isEqual)

const RemoteEditingContext =
  createContext<readonly RemoteEditingTarget[]>(NO_EDITING_TARGETS)

function useClientGroup(
  awareness: PresenceAwareness | null,
  group: string | null,
) {
  useEffect(
    () => (awareness && group ? nameClientGroup(awareness, group) : undefined),
    [awareness, group],
  )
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

/** What the others in the open room edit, one target per claimed node or field, each kept as long as the web editor shows its marker; none while native has not announced `presence`. */
export function useRemoteEditingTargets() {
  return use(RemoteEditingContext)
}

function UsersReport({ awareness }: { awareness: PresenceAwareness | null }) {
  const users = useRoomUsers(awareness)
  useReportedValue(
    'presence.users',
    useMemo(() => ({ users }), [users]),
  )
  return null
}

/**
 * Reports the other users in the open room and what they edit as
 * `presence.users`, and gives what they edit to the surfaces inside, held
 * for the web editor's minimum, both only to a native that announced
 * `presence`. Names the page's client after
 * `group`, so the other pages of its native editor are not among them.
 * Renders inside `BridgeSession`; without a room nobody else is there.
 */
export function RemotePresence({
  group = null,
  children,
}: {
  group?: string | null
  children: ReactNode
}) {
  const awareness = useRoomAwareness()
  useClientGroup(awareness, group)
  const reported = useNativeCapability('presence')
  const held = useHeldEditingTargets(
    useRemoteEditing(reported ? awareness : null, EDITING_ROOT_DOC),
  )
  return (
    <RemoteEditingContext value={held}>
      {reported && <UsersReport awareness={awareness} />}
      {children}
    </RemoteEditingContext>
  )
}
