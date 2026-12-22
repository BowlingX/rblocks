'use client'

import type { ComponentProps } from 'react'

import { AuthClientProvider } from '@rblocks/core/internal/app/auth/client.jsx'
import { WorkspaceConfigProvider } from '@rblocks/core/internal/app/workspace-config.jsx'
import { Toast } from '@rblocks/core/ui/toast'

import { eventWorkspace } from './collections-content'
import { editorSession } from './editor-session'
import { SceneApp } from './scene-app'

const fetchOptions = {
  customFetchImpl: () => Promise.resolve(Response.json(editorSession)),
}

/** The app of the event's site with an editor signed in, without a backend. */
export function EventApp({
  children,
  ...app
}: ComponentProps<typeof SceneApp>) {
  return (
    <SceneApp {...app}>
      <AuthClientProvider
        baseURL="http://localhost"
        fetchOptions={fetchOptions}
      >
        <WorkspaceConfigProvider value={eventWorkspace}>
          <Toast.Provider>{children}</Toast.Provider>
        </WorkspaceConfigProvider>
      </AuthClientProvider>
    </SceneApp>
  )
}
