'use client'

import { useMemo } from 'react'

import * as z from 'zod'

import { type AppAuthClient, useAuthClient } from '#app/auth/client.jsx'
import { createCachedTokenClient } from '#utils/cached-token-client.js'

const tokenTimes = z.object({ iat: z.number(), exp: z.number() })

function lifetimeMs(token: string) {
  const payload = token.split('.')[1] ?? ''
  try {
    const { iat, exp } = tokenTimes.parse(
      JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/'))),
    )
    return (exp - iat) * 1000
  } catch {
    return 0
  }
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
