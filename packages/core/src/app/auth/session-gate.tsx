'use client'

import { type ReactNode, Suspense, use, useEffect, useState } from 'react'

import { browser } from 'react-dom'

import { useSession } from './client.js'

interface SessionGateProps {
  /** Shown until the browser has taken over and the first session read settled. */
  fallback: ReactNode
  children: ReactNode
}

/** Caches, tokens and stores belong to the person who filled them, so a page never serves a second one. */
function useReloadForAnotherUser() {
  const userId = useSession().data?.user.id
  const [owner, setOwner] = useState(userId)
  if (!owner && userId) setOwner(userId)
  const changed = Boolean(owner && userId && owner !== userId)
  useEffect(() => {
    if (changed) window.location.reload()
  }, [changed])
  return changed
}

function SessionReady({ fallback, children }: SessionGateProps) {
  use(browser())
  const reloading = useReloadForAnotherUser()
  return useSession().isInitialPending || reloading ? fallback : children
}

/** Renders its children once the first session read on the client has settled. */
export function SessionGate({ fallback, children }: SessionGateProps) {
  return (
    <Suspense fallback={fallback}>
      <SessionReady fallback={fallback}>{children}</SessionReady>
    </Suspense>
  )
}
