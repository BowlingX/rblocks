'use client'

import { useHocuspocusEvent } from '@hocuspocus/provider-react'

import { reportPossibleSessionExpiry } from '#app/session-expired/session-expiry-reporter.js'

export function SessionExpiryBridge() {
  useHocuspocusEvent('authenticationFailed', () => {
    void reportPossibleSessionExpiry()
  })
  return null
}
