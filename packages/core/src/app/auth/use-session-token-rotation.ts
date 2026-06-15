'use client'

import { useEffect, useRef } from 'react'

import { useSession } from '#app/auth/client.jsx'

/**
 * Invokes `onRotate` when the better-auth session token is replaced while
 * staying signed in (e.g. `changePassword` with `revokeOtherSessions` deletes
 * all sessions and issues a fresh one). Long-lived websocket transports
 * authenticate with the cookies of their upgrade request, so they must
 * reconnect to pick up the rotated token.
 */
export function useOnSessionTokenRotation(onRotate: () => void) {
  const { data } = useSession()
  const token = data?.session.token ?? null
  const previousToken = useRef(token)

  useEffect(() => {
    const previous = previousToken.current
    previousToken.current = token
    if (previous && token && previous !== token) onRotate()
  }, [onRotate, token])
}
