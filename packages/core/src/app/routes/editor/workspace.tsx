'use client'

import { Suspense } from 'react'

import { Outlet } from 'react-router'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { EditorExtensions } from '#app/editor-extensions.jsx'
import { AppShell } from '#app/layouts/app-shell'
import { EditorWorkspaceGate } from '#app/routes/editor/editor-workspace-gate.jsx'
import { PublishFlow } from '#cms/publish'
import { SymbolTreeLiveCache } from '#cms/symbol-tree'

export { DocumentRoute } from '#app/routes/editor/documents/document-route.jsx'

/** The signed-in editor: workspace providers, the app shell and the routed content. */
export function Workspace() {
  const { can } = useCurrentUserPermissions()
  return (
    <PublishFlow enabled={can('publish_read')}>
      <SymbolTreeLiveCache />
      <EditorWorkspaceGate>
        <AppShell>
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </AppShell>
        <EditorExtensions />
      </EditorWorkspaceGate>
    </PublishFlow>
  )
}
