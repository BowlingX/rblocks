'use client'

import { type ReactNode, Suspense, use } from 'react'

import { browser } from 'react-dom'

import { useSession } from './client.jsx'

interface SessionGateProps {
  /** Shown until the browser has taken over and the first session read settled. */
  fallback: ReactNode
  children: ReactNode
}

function SessionReady({ fallback, children }: SessionGateProps) {
  use(browser())
  return useSession().isInitialPending ? fallback : children
}

/** Renders its children once the first session read on the client has settled. */
export function SessionGate({ fallback, children }: SessionGateProps) {
  return (
    <Suspense fallback={fallback}>
      <SessionReady fallback={fallback}>{children}</SessionReady>
    </Suspense>
  )
}
