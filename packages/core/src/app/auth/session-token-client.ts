'use client'

import { useMemo } from 'react'

import { type AppAuthClient, useAuthClient } from '#app/auth/client.jsx'
import { createCachedTokenClient } from '#utils/cached-token-client.js'

function lifetimeMs(token: string) {
  const payload = token.split('.')[1] ?? ''
  const { iat, exp } = JSON.parse(
    atob(payload.replaceAll('-', '+').replaceAll('_', '/')),
  ) as { iat: number; exp: number }
  return (exp - iat) * 1000
}

/** better-auth JWTs of the signed-in session, for app routes the backend's session cookie never reaches. */
export function createSessionTokenClient(
  authClient: Pick<AppAuthClient, 'token'>,
  now?: () => number,
) {
  return createCachedTokenClient(async () => {
    const { token } = await authClient.token({ fetchOptions: { throw: true } })
    return { token, ttlMs: lifetimeMs(token) }
  }, now)
}

export function useSessionTokenClient() {
  const authClient = useAuthClient()
  return useMemo(() => createSessionTokenClient(authClient), [authClient])
}
