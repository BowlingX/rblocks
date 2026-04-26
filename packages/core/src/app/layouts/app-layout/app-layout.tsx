'use client'

import { Outlet } from 'react-router'

import { useSession } from '#app/auth/client.jsx'
import { AppShell } from '#app/layouts/app-shell'

import { LoginScreen } from './login-screen.js'

export const AppLayout = () => {
  const { data } = useSession()

  if (!data?.session) {
    return <LoginScreen />
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}
