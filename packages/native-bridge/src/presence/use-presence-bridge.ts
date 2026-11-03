'use client'

import { use, useCallback, useEffect, useMemo } from 'react'

import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import {
  reconcileWith,
  useAwarenessSnapshot,
} from '@rblocks/core/internal/editor/presence/use-awareness-snapshot.js'
import { PresenceAvatarBase } from '@rblocks/core/internal/sync/presence-avatar-base.js'
import { useOptionalHocuspocusProvider } from '@rblocks/core/sync'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'

import type { PresenceUser } from '#protocol'

import { useBridge, useReportedValue } from '#bridge'
import { useSelection } from '#selection'

import { NO_USERS, presenceUsers } from './presence-users.js'
import { selectionPresence } from './selection-presence.js'

const reconcileUsers = reconcileWith<PresenceUser[]>(
  (a, b) => JSON.stringify(a) === JSON.stringify(b),
)

function useRemoteUsers(awareness: PresenceAwareness | null) {
  const avatarBase = use(PresenceAvatarBase)
  const compute = useCallback(
    (source: PresenceAwareness) =>
      presenceUsers(
        source,
        EDITING_ROOT_DOC,
        avatarBase && new URL(avatarBase, window.location.href).href,
      ),
    [avatarBase],
  )
  return useAwarenessSnapshot(awareness, NO_USERS, compute, reconcileUsers)
}

function useSelectionClaims(awareness: PresenceAwareness | null) {
  const selection = useSelection()
  const { readOnly } = useBridge().configure
  useEffect(() => {
    if (!awareness || readOnly) return
    const presence = selectionPresence(awareness, EDITING_ROOT_DOC)
    presence.claim(selection.getState().nodeIds)
    const unsubscribe = selection.subscribe((state, previous) => {
      if (state.nodeIds !== previous.nodeIds) presence.claim(state.nodeIds)
    })
    return () => {
      unsubscribe()
      presence.release()
    }
  }, [awareness, readOnly, selection])
}

/**
 * Presence in the open room: claims the selection as edited while editing is
 * on, reports `presence.users` and returns them for the overlay.
 */
export function usePresenceBridge() {
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null
  useSelectionClaims(awareness)
  const users = useRemoteUsers(awareness)
  useReportedValue(
    'presence.users',
    useMemo(() => ({ users }), [users]),
  )
  return users
}
