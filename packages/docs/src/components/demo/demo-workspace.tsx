'use client'

import { Suspense, useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { ViewportPresetId } from '@rblocks/core/ui/viewport-presets'

import { Editor, PresenceAvatars } from '@rblocks/core/editor'
import {
  LazyPreviewOverlay,
  LazyPreviewTopbarNav,
  LazyPreviewTopbarSelection,
} from '@rblocks/core/internal/app/routes/preview/lazy.js'
import { PreviewSlot } from '@rblocks/core/internal/app/routes/preview/preview-slot.jsx'
import { useOpenPreview } from '@rblocks/core/internal/app/routes/preview/use-open-preview.js'
import { useIsPreviewRoute } from '@rblocks/core/internal/app/routes/preview/use-preview-mode.js'
import { Menubar, type MenubarMenu } from '@rblocks/core/ui/layout/menubar'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Preview } from '@rblocks/core/ui/preview'
import { WebMcpServer } from '@rblocks/mcp/web'

import { demoComponents } from './registry'

const coveredStyle = { display: 'contents' } as const

function DemoTopbar({
  isPreview,
  playable,
  menus,
  onPlay,
}: {
  isPreview: boolean
  playable: boolean
  menus: MenubarMenu[]
  onPlay: () => void
}) {
  return (
    <Topbar
      menubar={
        <PreviewSlot
          active={isPreview}
          fallback={<Menubar menus={menus} />}
          pending={<Preview.MenuSkeleton />}
        >
          <LazyPreviewTopbarNav />
        </PreviewSlot>
      }
      actions={
        <PreviewSlot
          active={isPreview}
          pending={<Preview.MenuSkeleton controls={4} />}
        >
          <LazyPreviewTopbarSelection />
        </PreviewSlot>
      }
      trailing={
        <>
          <PresenceAvatars />
          {!isPreview && playable && <Preview.PlayButton onClick={onPlay} />}
        </>
      }
    />
  )
}

export function DemoWorkspace({
  doc,
  menus,
}: {
  doc: PageDocument<SchemaRegistry>
  menus: MenubarMenu[]
}) {
  const isPreview = useIsPreviewRoute()
  const openPreview = useOpenPreview()

  const handlePlay = useCallback(
    (presetId: ViewportPresetId) => {
      openPreview?.({ viewport: presetId })
    },
    [openPreview],
  )
  const handleTopbarPlay = useCallback(() => {
    openPreview?.()
  }, [openPreview])

  return (
    <>
      <DemoTopbar
        isPreview={isPreview}
        playable={openPreview != null}
        menus={menus}
        onPlay={handleTopbarPlay}
      />
      <div style={coveredStyle} inert={isPreview || undefined}>
        <Editor
          registry={demoComponents}
          doc={doc}
          initialView="fit"
          onPlay={handlePlay}
          suspendKeyBindings={isPreview}
        >
          <WebMcpServer canEdit />
        </Editor>
      </div>
      {isPreview && (
        <Suspense fallback={null}>
          <LazyPreviewOverlay />
        </Suspense>
      )}
    </>
  )
}
