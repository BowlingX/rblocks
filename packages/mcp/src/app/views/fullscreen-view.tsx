'use client'

import { useMemo, useState } from 'react'

import { Root as PreviewRoot } from '@rblocks/core/internal/ui/preview/preview-context.jsx'
import { Frame as PreviewFrame } from '@rblocks/core/internal/ui/preview/preview-frame.jsx'
import { MenuViewportSelection } from '@rblocks/core/internal/ui/preview/preview-menu-viewport-selection.jsx'
import { Button } from '@rblocks/core/ui/button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { FormattedMessage } from 'react-intl'

import type { PreviewState } from '../snapshot/use-preview.js'

import { messages } from '../app.lang.js'
import { DocumentContent } from './document-content.js'
import {
  DeletedBadge,
  PreviewBody,
  RefreshControl,
} from './preview-controls.js'
import { useReportFullscreenSize } from './use-inline-canvas.js'
import styles from './views.module.css'

export interface FullscreenViewProps {
  preview: PreviewState
  onExit: () => void
}

export function FullscreenView({ preview, onExit }: FullscreenViewProps) {
  const [ready, setReady] = useState(false)
  const revealKey = useMemo(
    () => JSON.stringify(preview.target.snapshot),
    [preview.target],
  )
  useReportFullscreenSize()
  return (
    <div className={styles['fullscreen']}>
      <PreviewRoot initialDevice="desktop">
        <Topbar
          menubar={
            <Button size="sm" variant="ghost" onClick={onExit}>
              <FormattedMessage {...messages.exitFullscreen} />
            </Button>
          }
          actions={<MenuViewportSelection />}
          trailing={
            <>
              <DeletedBadge {...preview} />
              <RefreshControl {...preview} />
            </>
          }
        />
        <div className={styles['topbarArea']}>
          <PreviewBody preview={preview}>
            {(document) => (
              <PreviewFrame
                contentReady={ready}
                revealKey={revealKey}
                onClose={onExit}
              >
                <DocumentContent
                  document={document}
                  snapshot={preview.target.snapshot}
                  onReadyChange={setReady}
                  onError={preview.onRenderError}
                />
              </PreviewFrame>
            )}
          </PreviewBody>
        </div>
      </PreviewRoot>
    </div>
  )
}
