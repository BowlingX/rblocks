'use client'

import { create } from 'zustand'

interface ReauthState {
  pending: PromiseWithResolvers<boolean> | null
  request: number
  settle: (confirmed: boolean) => void
}

export const useReauthStore = create<ReauthState>((set, get) => ({
  pending: null,
  request: 0,
  settle: (confirmed) => {
    const { pending } = get()
    if (!pending) return
    set({ pending: null })
    pending.resolve(confirmed)
  },
}))

export function requestReauth() {
  const { pending } = useReauthStore.getState()
  if (pending) return pending.promise
  const next = Promise.withResolvers<boolean>()
  useReauthStore.setState((state) => ({
    pending: next,
    request: state.request + 1,
  }))
  return next.promise
}
