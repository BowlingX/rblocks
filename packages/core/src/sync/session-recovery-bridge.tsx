'use client'

import { useRef } from 'react'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import {
  recoverSession,
  sessionGeneration,
} from '#app/session-expired/session-recovery.js'

/** Hands a room the server refused to the session recovery, so it authenticates again once the session renewed. */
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
