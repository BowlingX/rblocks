'use client'

import { PropsWithChildren, useEffect, useState } from 'react'

import { useSession } from '#app/auth/client.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'

export const AppLoader = ({ children }: PropsWithChildren) => {
  const [mounted, setMounted] = useState(false)
  const { isPending } = useSession()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || isPending) return <AppSkeleton />

  return children
}
