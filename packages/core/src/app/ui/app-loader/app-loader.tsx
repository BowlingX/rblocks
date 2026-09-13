'use client'

import type { PropsWithChildren } from 'react'

import { useSession } from '#app/auth/client.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'
import { useHydrated } from '#utils/use-hydrated'

export const AppLoader = ({ children }: PropsWithChildren) => {
  const hydrated = useHydrated()
  const { isInitialPending } = useSession()

  if (!hydrated || isInitialPending) return <AppSkeleton />

  return children
}
