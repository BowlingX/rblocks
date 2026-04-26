'use client'

import type { PropsWithChildren } from 'react'

import { Hocuspocus } from '#app/sync/hocuspocus.jsx'
import { EditorLayout } from '#ui/layout/editor-layout'

import { AppShellBottomBar } from './app-shell-bottom-bar.js'
import { AppShellLeftPanel } from './app-shell-left-panel.js'
import { AppShellRightPanel } from './app-shell-right-panel.js'
import { AppShellTopbar } from './app-shell-topbar.js'

export const AppShell = ({ children }: PropsWithChildren) => {
  return (
    <Hocuspocus>
      <EditorLayout.Root>
        <AppShellTopbar />
        <AppShellLeftPanel />
        <EditorLayout.Main>{children}</EditorLayout.Main>
        <AppShellRightPanel />
        <AppShellBottomBar />
      </EditorLayout.Root>
    </Hocuspocus>
  )
}
