'use client'

import { useEffect } from 'react'

import {
  useHocuspocusConnectionStatus,
  useHocuspocusSyncStatus,
} from '@hocuspocus/provider-react'

import { useDocumentSyncStore } from '#editor/document-sync-store.js'

/**
 * Bridges the active room's Hocuspocus connection/sync status into the global
 * document sync store, so non-room UI (top bar, etc.) can read it directly.
 *
 * Must be rendered inside a `<DocumentRoom>`.
 */
export function DocumentSyncStatusBridge() {
  const connection = useHocuspocusConnectionStatus()
  const sync = useHocuspocusSyncStatus()
  const setConnectionStatus = useDocumentSyncStore((s) => s.setConnectionStatus)
  const setSyncStatus = useDocumentSyncStore((s) => s.setSyncStatus)

  useEffect(() => {
    setConnectionStatus(connection)
  }, [connection, setConnectionStatus])

  useEffect(() => {
    setSyncStatus(sync)
  }, [sync, setSyncStatus])

  useEffect(() => {
    return () => {
      setConnectionStatus(null)
      setSyncStatus(null)
    }
  }, [setConnectionStatus, setSyncStatus])

  return null
}
