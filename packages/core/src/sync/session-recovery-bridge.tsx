'use client'

import { useRef } from 'react'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import {
  recoverSession,
  sessionGeneration,
} from '#app/session-expired/session-recovery.js'

/**
 * Hands a room the server refused to the session recovery, which renews the
 * session unless a renewal finished since the room began authenticating:
 * after one that renewed, the socket reconnects and the room authenticates
 * again; after one that could not, the room stays refused, as native, told
 * so, decides the rest. A refusal while a renewal runs waits for it.
 */
export function SessionRecoveryBridge() {
  const openedIn = useRef<number | null>(null)
  useHocuspocusEvent('open', () => {
    openedIn.current = sessionGeneration()
  })
  useHocuspocusEvent('authenticationFailed', () => {
    const startedIn = openedIn.current ?? sessionGeneration()
    void recoverSession('collaboration', startedIn)
  })
  return null
}
