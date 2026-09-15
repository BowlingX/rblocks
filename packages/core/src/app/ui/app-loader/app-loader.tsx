'use client'

import { type PropsWithChildren, Suspense, use } from 'react'

import { browser } from 'react-dom'

import { useSession } from '#app/auth/client.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'

const SessionGate = ({ children }: PropsWithChildren) => {
  use(browser())
  return useSession().isInitialPending ? <AppSkeleton /> : children
}

export const AppLoader = ({ children }: PropsWithChildren) => (
  <Suspense fallback={<AppSkeleton />}>
    <SessionGate>{children}</SessionGate>
  </Suspense>
)
