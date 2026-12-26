'use client'

import { useMemo, useState } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { AppSkeleton } from '@rblocks/core/app/ui/app-skeleton'
import { RoomVirtualizer } from '@rblocks/core/editor/virtual-room'
import { PreviewShellProvider } from '@rblocks/core/internal/app/routes/preview/preview-shell-provider.jsx'
import { RouteErrorBoundary } from '@rblocks/core/internal/app/routes/route-error-boundary.jsx'
import {
  type WorkspaceConfigValue,
  WorkspaceConfigProvider,
} from '@rblocks/core/internal/app/workspace-config.jsx'
import { Logo } from '@rblocks/core/ui/layout/logo'
import { type MenubarMenu } from '@rblocks/core/ui/layout/menubar'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { TooltipProvider } from '@rblocks/core/ui/tooltip'
import { useTheme as useSiteTheme } from 'next-themes'
import { useRouter } from 'next/navigation'
import { RouterProvider, createMemoryRouter } from 'react-router'

import { MockCmsProvider } from '@/components/cms-mock/mock-cms-provider'

import { useResolvedScheme } from '../use-resolved-scheme'
import { createDemoDocument } from './create-demo-document'
import { DEMO_DOCUMENT_ID, DEMO_TREE_ID } from './demo-ids'
import { DemoWorkspace } from './demo-workspace'
import { demoParticipants, VISITOR_USER } from './participants'
import { demoComponents, demoDocumentTypes, demoSchemas } from './registry'
import { buildExampleScenario } from './scenario'

const scenario = buildExampleScenario()

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: demoSchemas,
  componentRegistry: demoComponents,
  documentTypeRegistry: demoDocumentTypes,
}

function useDemoMenus() {
  const router = useRouter()
  return useMemo<MenubarMenu[]>(
    () => [
      {
        label: 'reactive blocks',
        trigger: <Logo size={20} />,
        items: [{ label: 'Documentation', onClick: () => router.push('/') }],
      },
    ],
    [router],
  )
}

/** The preview mode lives on a /preview URL suffix, kept out of the browser URL so the statically exported demo page stays routable. */
function createDemoRouter(
  doc: ReturnType<typeof createDemoDocument>,
  menus: MenubarMenu[],
) {
  return createMemoryRouter(
    [
      {
        path: '/documents/:documentTreeId/*',
        ErrorBoundary: RouteErrorBoundary,
        element: (
          <PreviewShellProvider>
            <DemoWorkspace doc={doc} menus={menus} />
          </PreviewShellProvider>
        ),
      },
    ],
    // ?v= is normally written by the editor's workspace gate; the demo has
    // no gate, so the baseline variant is seeded directly.
    { initialEntries: [`/documents/${DEMO_TREE_ID}?v=${DEMO_DOCUMENT_ID}`] },
  )
}

export function EditorDemo() {
  const scheme = useResolvedScheme()
  const { setTheme } = useSiteTheme()
  const menus = useDemoMenus()
  const [doc] = useState(() => createDemoDocument('reactive blocks demo'))
  const [memoryRouter] = useState(() => createDemoRouter(doc, menus))

  return (
    <ThemeProvider
      theme={scheme}
      onThemeChange={setTheme}
      className="[--blocks-editor-height:100dvh]"
    >
      <LanguageProviderBase fallback={<AppSkeleton />}>
        <MockCmsProvider doc={doc} assets fallback={<AppSkeleton />}>
          <WorkspaceConfigProvider value={workspaceConfig}>
            <RoomVirtualizer
              doc={doc}
              participants={demoParticipants}
              visitor={VISITOR_USER}
              scenario={scenario}
            >
              <TooltipProvider>
                <RouterProvider router={memoryRouter} />
              </TooltipProvider>
            </RoomVirtualizer>
          </WorkspaceConfigProvider>
        </MockCmsProvider>
      </LanguageProviderBase>
    </ThemeProvider>
  )
}
