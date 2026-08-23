'use client'

import { type PropsWithChildren, type ReactNode, Suspense } from 'react'

/**
 * Swaps a topbar slot to its lazy preview control while preview mode is
 * active, showing `pending` until the chunk has loaded.
 */
export function PreviewSlot({
  active,
  fallback,
  pending,
  children,
}: PropsWithChildren<{
  active: boolean
  fallback?: ReactNode
  pending: ReactNode
}>) {
  if (!active) return fallback ?? null
  return <Suspense fallback={pending}>{children}</Suspense>
}
