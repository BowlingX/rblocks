'use client'

import { useEffect, useState } from 'react'

import { useAuthClient } from '#app/auth/client.jsx'

import type { AuthorizeAppClient } from './authorize-app-screen.js'

export function useClientMetadata(
  clientId: string,
  enabled: boolean,
): AuthorizeAppClient | null {
  const authClient = useAuthClient()
  const [client, setClient] = useState<AuthorizeAppClient | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const load = async () => {
      const { data } = await authClient.oauth2.publicClient({
        query: { client_id: clientId },
      })
      if (cancelled) return
      setClient({
        clientId,
        clientName: data?.client_name,
        clientUri: data?.client_uri,
      })
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [authClient, clientId, enabled])

  return client
}
