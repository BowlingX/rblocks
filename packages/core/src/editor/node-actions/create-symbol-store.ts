'use client'

import { create } from 'zustand'

interface CreateSymbolDialogState {
  open: boolean
  nodeId: string | null
  openFor(nodeId: string): void
  close(): void
}

export const useCreateSymbolDialog = create<CreateSymbolDialogState>((set) => ({
  open: false,
  nodeId: null,
  openFor: (nodeId) => set({ open: true, nodeId }),
  close: () => set({ open: false, nodeId: null }),
}))
