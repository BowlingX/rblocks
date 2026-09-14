'use client'

import { Outlet } from 'react-router'

import { useSession } from '#app/auth/client.jsx'
import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { EditorExtensions } from '#app/editor-extensions.jsx'
import { AppShell } from '#app/layouts/app-shell'
import { EditorWorkspaceGate } from '#app/routes/editor/editor-workspace-gate.jsx'
import { PublishFlow } from '#cms/publish'
import { SymbolTreeLiveCache } from '#cms/symbol-tree'

import { LoginScreen } from './login-screen.js'
import { SecondFactorSetupScreen } from './second-factor-setup-screen.js'

export const AppLayout = () => {
  const { data } = useSession()
  const { can } = useCurrentUserPermissions()

  if (!data?.session) {
    return <LoginScreen />
  }
  if (data.secondFactorRequired) {
    return <SecondFactorSetupScreen />
  }

  return (
    <PublishFlow enabled={can('publish_read')}>
      <SymbolTreeLiveCache />
      <EditorWorkspaceGate>
        <AppShell>
          <Outlet />
        </AppShell>
        <EditorExtensions />
      </EditorWorkspaceGate>
    </PublishFlow>
  )
}
