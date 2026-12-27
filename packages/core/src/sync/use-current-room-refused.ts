'use client'

import { useEffect, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { useOptionalHocuspocusProvider } from './use-optional-hocuspocus-provider.js'

/** True once the server refused the open room; false outside a room. */
export function useCurrentRoomRefused() {
  const provider = useOptionalHocuspocusProvider()
  const [refused, setRefused] = useState<HocuspocusProvider | null>(null)

  useEffect(() => {
    if (!provider) return
    const onRefused = () => setRefused(provider)
    provider.on('authenticationFailed', onRefused)
    return () => {
      provider.off('authenticationFailed', onRefused)
    }
  }, [provider])

  return provider !== null && refused === provider
}
