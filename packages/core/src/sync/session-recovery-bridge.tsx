'use client'

import { useRef } from 'react'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import {
  recoverSession,
  sessionGeneration,
} from '#app/session-expired/session-recovery.js'

/**
 * Hands a room the server refused to the session recovery; after a renewal
 * the socket reconnects and the room authenticates again. A refusal of a
 * socket opened before the latest renewal finished renews nothing, as that
 * renewal reconnects it already.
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
