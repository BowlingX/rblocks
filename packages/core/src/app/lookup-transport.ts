'use client'

import { useMemo } from 'react'

import { useSessionTokenClient } from '#app/auth/session-token-client.js'
import { createFetchLookupTransport } from '#cms/lookups/fetch-transport.js'

export function useLookupTransport(url: string | undefined) {
  const tokens = useSessionTokenClient()
  return useMemo(
    () => (url ? createFetchLookupTransport(url, tokens) : undefined),
    [url, tokens],
  )
}
