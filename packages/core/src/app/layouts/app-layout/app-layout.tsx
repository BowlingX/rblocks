'use client'

import { Suspense } from 'react'

import { useSession } from '#app/auth/client.jsx'
import { LazyWorkspace } from '#app/routes/editor/lazy.js'
import { AppSkeleton } from '#app/ui/app-skeleton'

import { LoginScreen } from './login-screen.js'
import { SecondFactorSetupScreen } from './second-factor-setup-screen.js'

export const AppLayout = () => {
  const { data } = useSession()

  if (!data?.session) {
    return <LoginScreen />
  }
  if (data.secondFactorRequired) {
    return <SecondFactorSetupScreen />
  }

  return (
    <Suspense fallback={<AppSkeleton />}>
      <LazyWorkspace />
    </Suspense>
  )
}
