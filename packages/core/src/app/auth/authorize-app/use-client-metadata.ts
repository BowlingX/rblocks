'use client'

import { useEffect, useState } from 'react'

import { useAuthClient } from '#app/auth/client.jsx'
import { OAUTH_CLIENT_SCOPES_PATH } from '#auth-actions'

import type { AuthorizeAppClient } from './authorize-app-screen.js'

interface ConsentClient extends AuthorizeAppClient {
  scopes: string[]
}

export function useClientMetadata(clientId: string, enabled: boolean) {
  const authClient = useAuthClient()
  const [client, setClient] = useState<ConsentClient | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const load = async () => {
      const query = { client_id: clientId }
      const [{ data }, { data: registered }] = await Promise.all([
        authClient.oauth2.publicClient({ query }),
        authClient.$fetch<{ scopes: string[] }>(OAUTH_CLIENT_SCOPES_PATH, {
          method: 'GET',
          query,
        }),
      ])
      if (cancelled) return
      setClient({
        clientId,
        clientName: data?.client_name,
        clientUri: data?.client_uri,
        scopes: registered?.scopes ?? [],
      })
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [authClient, clientId, enabled])

  return client
}
