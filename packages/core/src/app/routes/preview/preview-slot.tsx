'use client'

import {
  Activity,
  type PropsWithChildren,
  type ReactNode,
  Suspense,
} from 'react'

/**
 * Swaps a topbar slot to its lazy preview control while preview mode is
 * active, showing `pending` until the chunk has loaded. The fallback stays
 * mounted while hidden.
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
  return (
    <>
      <Activity mode={active ? 'hidden' : 'visible'}>{fallback}</Activity>
      {active && <Suspense fallback={pending}>{children}</Suspense>}
    </>
  )
}
