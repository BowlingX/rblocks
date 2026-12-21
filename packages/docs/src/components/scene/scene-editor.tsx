'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { AppSkeleton } from '@rblocks/core/app/ui/app-skeleton'
import { Editor, PresenceAvatars } from '@rblocks/core/editor'
import {
  createScenarioPlayhead,
  RoomVirtualizer,
} from '@rblocks/core/editor/virtual-room'
import { Logo } from '@rblocks/core/ui/layout/logo'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { TooltipProvider } from '@rblocks/core/ui/tooltip'

import { MockCmsProvider } from '../cms-mock/mock-cms-provider'
import { createDemoDocument } from '../demo/create-demo-document'
import { demoParticipants, VISITOR_USER } from '../demo/participants'
import { demoComponents } from '../demo/registry'
import { Intro } from '../home/intro'
import { useResolvedScheme } from '../use-resolved-scheme'
import { followFramePosition, markSceneReady } from './scene-frame'
import { buildScene, type SceneLayout } from './scene-script'

const NARROW_WIDTH = 200

function readLayout(): SceneLayout {
  const { innerWidth } = window.parent
  if (innerWidth < 768) return 'phone'
  return innerWidth < 1024 ? 'tablet' : 'desktop'
}

function subscribeLayout(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

function sidebarSizing(layout: SceneLayout, open: boolean) {
  return {
    collapsed: !open,
    width: layout === 'desktop' ? undefined : NARROW_WIDTH,
  }
}

function Scene({ layout }: { layout: SceneLayout }) {
  const [doc] = useState(() => createDemoDocument('Conference'))
  const [layersOpen, setLayersOpen] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [playhead] = useState(() =>
    createScenarioPlayhead(
      buildScene({
        layout,
        onLayersChange: setLayersOpen,
        onInspectorChange: setInspectorOpen,
      }),
    ),
  )
  const sidebars = useMemo(
    () => ({
      left: sidebarSizing(layout, layersOpen),
      right: sidebarSizing(layout, inspectorOpen),
    }),
    [layout, layersOpen, inspectorOpen],
  )

  useEffect(() => {
    document.body.inert = true
    return followFramePosition(playhead)
  }, [playhead])

  return (
    <RoomVirtualizer
      doc={doc}
      participants={demoParticipants}
      visitor={VISITOR_USER}
      frame={layout === 'desktop' ? 'primary' : 'secondary'}
      playhead={playhead}
    >
      <Topbar menubar={<Logo size={20} />} trailing={<PresenceAvatars />} />
      <Editor
        registry={demoComponents}
        doc={doc}
        sidebars={sidebars}
        emptyPlaceholder={<Intro />}
        onReady={markSceneReady}
        suspendKeyBindings
      />
    </RoomVirtualizer>
  )
}

/** The editor without its app around it, building a page up to the position the homepage asks for. */
export function SceneEditor() {
  const scheme = useResolvedScheme()
  const layout = useSyncExternalStore(
    subscribeLayout,
    readLayout,
    () => 'desktop' as const,
  )

  return (
    <ThemeProvider theme={scheme} className="editor-scene">
      <LanguageProviderBase locale="en" fallback={<AppSkeleton />}>
        <MockCmsProvider>
          <TooltipProvider>
            <Scene key={layout} layout={layout} />
          </TooltipProvider>
        </MockCmsProvider>
      </LanguageProviderBase>
    </ThemeProvider>
  )
}
