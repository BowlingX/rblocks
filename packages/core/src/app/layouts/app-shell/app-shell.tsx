'use client'

import { Activity, type PropsWithChildren } from 'react'

import { useIsCmsRoute } from '#app/routes/cms/cms-path.js'
import { PreviewShellProvider } from '#app/routes/preview/preview-shell-provider.jsx'
import { useIsPreviewRoute } from '#app/routes/preview/use-preview-mode.js'
import { useEditorInstanceId } from '#editor/editor-instance-context.jsx'
import { EditorLayout } from '#ui/layout/editor-layout'

import { AppShellBottomBar } from './app-shell-bottom-bar.js'
import { AppShellLeftPanel } from './app-shell-left-panel.js'
import { AppShellRightPanel } from './app-shell-right-panel.js'
import { AppShellTopbar } from './app-shell-topbar.js'

const coveredStyle = { display: 'contents' } as const

export const AppShell = ({ children }: PropsWithChildren) => {
  const instanceId = useEditorInstanceId()
  const isPreview = useIsPreviewRoute()
  const panels = useIsCmsRoute() ? 'hidden' : 'visible'
  return (
    <PreviewShellProvider>
      <EditorLayout.Root instanceId={instanceId ?? undefined}>
        <AppShellTopbar />
        <div style={coveredStyle} inert={isPreview || undefined}>
          <Activity mode={panels}>
            <AppShellLeftPanel />
          </Activity>
          <EditorLayout.Main>{children}</EditorLayout.Main>
          <Activity mode={panels}>
            <AppShellRightPanel />
            <AppShellBottomBar />
          </Activity>
        </div>
      </EditorLayout.Root>
    </PreviewShellProvider>
  )
}
