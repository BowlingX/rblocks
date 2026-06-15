'use client'

import { create } from 'zustand'

interface SessionExpiredState {
  expired: boolean
  markExpired: () => void
}

export const useSessionExpiredStore = create<SessionExpiredState>((set) => ({
  expired: false,
  markExpired: () => set({ expired: true }),
}))
