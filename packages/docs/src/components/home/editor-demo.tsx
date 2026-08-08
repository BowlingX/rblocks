'use client'

import { type CSSProperties, useMemo } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { createPageDocument } from '@rblocks/core/cms'
import { Editor } from '@rblocks/core/editor'
import { RoomVirtualizer } from '@rblocks/core/editor/virtual-room'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { makeYDoc } from '@rblocks/core/yjs'
import { useTheme as useSiteTheme } from 'next-themes'

import { demoParticipants, VISITOR_USER } from '../demo/participants'
import { demoComponents, demoSchemas } from '../demo/registry'
import { buildHomepageScenario } from '../demo/scenario'
import { useResolvedScheme } from '../use-resolved-scheme'
import { DemoSkeleton } from './demo-skeleton'

const STAGE_STYLE = {
  '--blocks-editor-height': '100%',
} as CSSProperties

const scenario = buildHomepageScenario()

export function EditorDemo() {
  const scheme = useResolvedScheme()
  const { setTheme } = useSiteTheme()

  const doc = useMemo(() => {
    const document = createPageDocument({
      ydoc: makeYDoc(),
      registry: demoSchemas,
    })
    document.setName('rblocks — home')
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
    <div
      className="relative h-[calc(100dvh-3.5rem)] overflow-hidden"
      style={STAGE_STYLE}
    >
      <div
        aria-hidden
        data-blocks-topbar=""
        className="pointer-events-none fixed inset-x-0 top-0 h-14"
      />
      <ThemeProvider theme={scheme} onThemeChange={setTheme} className="h-full">
        <LanguageProviderBase fallback={<DemoSkeleton />}>
          <RoomVirtualizer
            doc={doc}
            participants={demoParticipants}
            visitor={VISITOR_USER}
            options={roomOptions}
            scenario={scenario}
          >
            <Editor registry={demoComponents} doc={doc} initialView="fit" />
          </RoomVirtualizer>
        </LanguageProviderBase>
      </ThemeProvider>
    </div>
  )
}
