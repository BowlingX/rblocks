'use client'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import { reportPossibleSessionExpiry } from '#app/session-expired'

export function SessionExpiryBridge() {
  useHocuspocusEvent('authenticationFailed', () => {
    void reportPossibleSessionExpiry()
  })
  return null
}
