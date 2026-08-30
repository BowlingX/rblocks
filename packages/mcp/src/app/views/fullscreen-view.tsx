'use client'

import { useState } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { Button } from '@rblocks/core/ui/button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Root as PreviewRoot } from '@rblocks/core/ui/preview/preview-context.jsx'
import { Frame as PreviewFrame } from '@rblocks/core/ui/preview/preview-frame.jsx'
import { MenuViewportSelection } from '@rblocks/core/ui/preview/preview-menu-viewport-selection.jsx'
import { FormattedMessage } from 'react-intl'

import { messages } from '../app.lang.js'
import { DocumentContent } from './document-content.js'
import { useReportFullscreenSize } from './use-inline-canvas.js'
import styles from './views.module.css'

export interface FullscreenViewProps {
  document: StaticDocument
  revealKey: string
  onExit: () => void
  onErrorChange: (failed: boolean) => void
}

export function FullscreenView({
  document,
  revealKey,
  onExit,
  onErrorChange,
}: FullscreenViewProps) {
  const [ready, setReady] = useState(false)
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
        />
        <div className={styles['fullscreenArea']}>
          <PreviewFrame
            contentReady={ready}
            revealKey={revealKey}
            onClose={onExit}
          >
            <DocumentContent
              document={document}
              onReadyChange={setReady}
              onErrorChange={onErrorChange}
            />
          </PreviewFrame>
        </div>
      </PreviewRoot>
    </div>
  )
}
