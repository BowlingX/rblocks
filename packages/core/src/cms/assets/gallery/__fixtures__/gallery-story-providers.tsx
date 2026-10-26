import type { PropsWithChildren } from 'react'

import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'
import { Toast, Toaster } from '#ui/toast'

/** The providers the asset gallery dialogs need: a fresh story Apollo client, the workspace config and toasts. */
export function GalleryStoryProviders({
  workspaceConfig,
  children,
}: PropsWithChildren<{ workspaceConfig: WorkspaceConfigValue }>) {
  return (
    <StoryApolloProvider>
      <WorkspaceConfigProvider value={workspaceConfig}>
        <Toast.Provider>
          {children}
          <Toaster />
        </Toast.Provider>
      </WorkspaceConfigProvider>
    </StoryApolloProvider>
  )
}
