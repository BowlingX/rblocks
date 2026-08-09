'use client'

import { useMemo } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { AppSkeleton } from '@rblocks/core/app/ui/app-skeleton'
import { createPageDocument } from '@rblocks/core/cms'
import { Editor, PresenceAvatars } from '@rblocks/core/editor'
import { RoomVirtualizer } from '@rblocks/core/editor/virtual-room'
import { Logo } from '@rblocks/core/ui/layout/logo'
import { Menubar, type MenubarMenu } from '@rblocks/core/ui/layout/menubar'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { makeYDoc } from '@rblocks/core/yjs'
import { useTheme as useSiteTheme } from 'next-themes'
import { useRouter } from 'next/navigation'

import { demoParticipants, VISITOR_USER } from '../demo/participants'
import { demoComponents, demoSchemas } from '../demo/registry'
import { buildExampleScenario } from '../demo/scenario'
import { useResolvedScheme } from '../use-resolved-scheme'

const scenario = buildExampleScenario()

export function EditorDemo() {
  const scheme = useResolvedScheme()
  const { setTheme } = useSiteTheme()
  const router = useRouter()

  const menus = useMemo<MenubarMenu[]>(
    () => [
      {
        label: 'rblocks',
        trigger: <Logo size={20} />,
        items: [{ label: 'Documentation', onClick: () => router.push('/') }],
      },
    ],
    [router],
  )

  const doc = useMemo(() => {
    const document = createPageDocument({
      ydoc: makeYDoc(),
      registry: demoSchemas,
    })
    document.setName('rblocks — example')
    document.undoManager.clear()
    return document
  }, [])

  const roomOptions = useMemo(
    () =>
      typeof window === 'undefined'
        ? undefined
        : {
            reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)')
              .matches,
          },
    [],
  )

  return (
    <ThemeProvider
      theme={scheme}
      onThemeChange={setTheme}
      className="[--blocks-editor-height:100dvh]"
    >
      <LanguageProviderBase fallback={<AppSkeleton />}>
        <RoomVirtualizer
          doc={doc}
          participants={demoParticipants}
          visitor={VISITOR_USER}
          options={roomOptions}
          scenario={scenario}
        >
          <Topbar
            menubar={<Menubar menus={menus} />}
            trailing={<PresenceAvatars />}
          />
          <Editor registry={demoComponents} doc={doc} initialView="fit" />
        </RoomVirtualizer>
      </LanguageProviderBase>
    </ThemeProvider>
  )
}
