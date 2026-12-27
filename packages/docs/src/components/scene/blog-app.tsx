'use client'

import type { ComponentProps } from 'react'

import { AuthClientProvider } from '@rblocks/core/internal/app/auth/client.jsx'
import { WorkspaceConfigProvider } from '@rblocks/core/internal/app/workspace-config.jsx'
import { Toast } from '@rblocks/core/ui/toast'

import { blogWorkspace } from './collections-content'
import { editorSession } from './editor-session'
import { SceneApp } from './scene-app'

const fetchOptions = {
  customFetchImpl: () => Promise.resolve(Response.json(editorSession)),
}

/** The app of the blog with an editor signed in, without a backend. */
export function BlogApp({ children, ...app }: ComponentProps<typeof SceneApp>) {
  return (
    <SceneApp {...app}>
      <AuthClientProvider
        baseURL="http://localhost"
        fetchOptions={fetchOptions}
      >
        <WorkspaceConfigProvider value={blogWorkspace}>
          <Toast.Provider>{children}</Toast.Provider>
        </WorkspaceConfigProvider>
      </AuthClientProvider>
    </SceneApp>
  )
}
