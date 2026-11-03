'use client'

import { useMemo } from 'react'

import type { DocumentTargetState } from '@rblocks/core/app/document-session'

import { useDocumentSyncStore } from '@rblocks/core/internal/editor/document-sync-store.js'

import type { SessionStatus } from '#surfaces/session-status.js'

/** The target state of the session with the sync state of its room. */
export function useSessionStatus({
  status,
  target,
  removed,
}: DocumentTargetState): SessionStatus {
  const connection = useDocumentSyncStore((s) => s.connectionStatus)
  const sync = useDocumentSyncStore((s) => s.syncStatus)
  return useMemo(
    () => ({ status, target, removed, connection, sync }),
    [status, target, removed, connection, sync],
  )
}
