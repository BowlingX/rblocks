'use client'

import { create } from 'zustand'

/**
 * High-level document lifecycle state shown in chrome (top bar etc.).
 * - `idle`        – no document selected (welcome / empty workspace)
 * - `loading`     – first-ever load of a document, nothing to show yet
 * - `switching`   – active document is rendered but a different one is being loaded in the background
 * - `ready`       – the active document is fully synced and being edited
 * - `reconnecting` – connection dropped; we still show the cached active doc
 */
export type DocumentLifecycle =
  | 'idle'
  | 'loading'
  | 'switching'
  | 'ready'
  | 'reconnecting'

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'
export type SyncStatus = 'synced' | 'syncing'

interface DocumentSyncState {
  /** Document currently mounted/visible in the editor. */
  activeDocumentId: string | null
  /** Variant currently open in the editor (resolved `?v=` / baseline). */
  activeVariantId: string | null
  /** Document the user wants to switch to (URL target). Null when it matches active. */
  pendingDocumentId: string | null
  /** Coarse lifecycle, derived from active/pending/connection. */
  lifecycle: DocumentLifecycle
  /** Hocuspocus connection status mirrored from the active room. */
  connectionStatus: ConnectionStatus | null
  /** Hocuspocus sync status mirrored from the active room. */
  syncStatus: SyncStatus | null
  /**
   * Browser-level online state from `navigator.onLine`. Distinct from
   * `connectionStatus`: the websocket may still report `connected` for a few
   * seconds after the browser drops the network, so this provides immediate
   * feedback while the heartbeat catches up.
   */
  online: boolean
}

interface DocumentSyncActions {
  setActiveDocumentId: (id: string | null) => void
  setActiveVariantId: (id: string | null) => void
  setPendingDocumentId: (id: string | null) => void
  setLifecycle: (lifecycle: DocumentLifecycle) => void
  setConnectionStatus: (status: ConnectionStatus | null) => void
  setSyncStatus: (status: SyncStatus | null) => void
  setOnline: (online: boolean) => void
  reset: () => void
}

const initialState: DocumentSyncState = {
  activeDocumentId: null,
  activeVariantId: null,
  pendingDocumentId: null,
  lifecycle: 'idle',
  connectionStatus: null,
  syncStatus: null,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
}

export const useDocumentSyncStore = create<
  DocumentSyncState & DocumentSyncActions
>((set) => ({
  ...initialState,
  setActiveDocumentId: (id) =>
    set(
      id
        ? { activeDocumentId: id }
        : { activeDocumentId: null, lifecycle: 'idle' },
    ),
  setActiveVariantId: (id) => set({ activeVariantId: id }),
  setPendingDocumentId: (id) => set({ pendingDocumentId: id }),
  setLifecycle: (lifecycle) => set({ lifecycle }),
  setConnectionStatus: (status) => set({ connectionStatus: status }),
  setSyncStatus: (status) => set({ syncStatus: status }),
  setOnline: (online) => set({ online }),
  reset: () => set(initialState),
}))

if (typeof window !== 'undefined') {
  const update = () =>
    useDocumentSyncStore.getState().setOnline(navigator.onLine)
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
}
