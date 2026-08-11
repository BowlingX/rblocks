'use client'

import type { PropsWithChildren } from 'react'

import { useEditorInstanceId } from '#editor/editor-instance-context.jsx'
import { EditorLayout } from '#ui/layout/editor-layout'

import { AppShellBottomBar } from './app-shell-bottom-bar.js'
import { AppShellLeftPanel } from './app-shell-left-panel.js'
import { AppShellRightPanel } from './app-shell-right-panel.js'
import { AppShellTopbar } from './app-shell-topbar.js'

export const AppShell = ({ children }: PropsWithChildren) => {
  const instanceId = useEditorInstanceId()
  return (
    <EditorLayout.Root instanceId={instanceId ?? undefined}>
      <AppShellTopbar />
      <AppShellLeftPanel />
      <EditorLayout.Main>{children}</EditorLayout.Main>
      <AppShellRightPanel />
      <AppShellBottomBar />
    </EditorLayout.Root>
  )
}
