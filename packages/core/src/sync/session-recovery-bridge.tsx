'use client'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import { recoverSession } from '#app/session-expired/session-recovery.js'

/** Hands a room the server refused to the session recovery; after a renewal the socket reconnects and the room authenticates again. */
export function SessionRecoveryBridge() {
  useHocuspocusEvent('authenticationFailed', () => {
    void recoverSession('collaboration')
  })
  return null
}
