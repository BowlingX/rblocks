'use client'

import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import { useOptionalHocuspocusProvider } from '@rblocks/core/sync'

/** The awareness of the open room; null without a room. */
export function useRoomAwareness() {
  const provider = useOptionalHocuspocusProvider()
  return (provider?.awareness ?? null) as PresenceAwareness | null
}
