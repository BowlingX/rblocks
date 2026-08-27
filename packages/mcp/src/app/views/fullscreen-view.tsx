'use client'

import { useState } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { Button } from '@rblocks/core/ui/button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Preview } from '@rblocks/core/ui/preview'
import { FormattedMessage } from 'react-intl'

import { messages } from '../app.lang.js'
import { DocumentContent } from './document-content.js'
import styles from './views.module.css'

export interface FullscreenViewProps {
  document: StaticDocument
  revealKey: string
  onExit: () => void
  onErrorChange: (failed: boolean) => void
}

/** The editor's preview frame: device presets, resize handles, its own scrolling. */
export function FullscreenView({
  document,
  revealKey,
  onExit,
  onErrorChange,
}: FullscreenViewProps) {
  const [ready, setReady] = useState(false)
  return (
    <div className={styles['fullscreen']}>
      <Preview.Root initialDevice="desktop">
        <Topbar
          menubar={
            <Button size="sm" variant="ghost" onClick={onExit}>
              <FormattedMessage {...messages.exitFullscreen} />
            </Button>
          }
          actions={<Preview.MenuViewportSelection />}
        />
        <div className={styles['fullscreenArea']}>
          <Preview.Frame
            contentReady={ready}
            revealKey={revealKey}
            onClose={onExit}
          >
            <DocumentContent
              document={document}
              onReadyChange={setReady}
              onErrorChange={onErrorChange}
            />
          </Preview.Frame>
        </div>
      </Preview.Root>
    </div>
  )
}
