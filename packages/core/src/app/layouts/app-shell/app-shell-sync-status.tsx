'use client'

import { useShallow } from 'zustand/react/shallow'

import { useDocumentSyncStore } from '#editor'

import { SyncStatusIndicator } from './sync-status-indicator.js'

export const AppShellSyncStatus = () => {
  const props = useDocumentSyncStore(
    useShallow((s) => ({
      lifecycle: s.lifecycle,
      connection: s.connectionStatus,
      sync: s.syncStatus,
      online: s.online,
    })),
  )

  return <SyncStatusIndicator {...props} />
}
