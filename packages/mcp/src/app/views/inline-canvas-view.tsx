'use client'

import { useCallback, useMemo, useRef } from 'react'

import { IFrame } from '@rblocks/core/frame'
import { Button } from '@rblocks/core/ui/button'
import { InfiniteCanvas, type InfiniteCanvasRef } from '@rblocks/core/ui/canvas'
import { TooltipIconButton } from '@rblocks/core/ui/icon-button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Text } from '@rblocks/core/ui/text'
import { RotateCcw, Scan } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { RenderTarget } from '#tools/render/target.js'

import type { PreviewState } from '../snapshot/use-preview.js'

import { messages } from '../app.lang.js'
import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import { DocumentContent } from './document-content.js'
import { MIN_ZOOM, VIEWPORT_WIDTH } from './inline-size.js'
import {
  DeletedBadge,
  PreviewBody,
  RefreshControl,
} from './preview-controls.js'
import { useInlineCanvas } from './use-inline-canvas.js'
import styles from './views.module.css'

interface CanvasControlsProps {
  preview: PreviewState
  onReset: () => void
  onFit: () => void
}

function CanvasControls({ preview, onReset, onFit }: CanvasControlsProps) {
  const intl = useIntl()
  const placed = preview.content !== null
  return (
    <>
      <TooltipIconButton
        label={intl.formatMessage(messages.resetView)}
        icon={<RotateCcw />}
        disabled={!placed}
        onClick={onReset}
      />
      <TooltipIconButton
        label={intl.formatMessage(messages.fitToView)}
        icon={<Scan />}
        disabled={!placed}
        onClick={onFit}
      />
      <RefreshControl {...preview} />
    </>
  )
}

function EditorLink({ url }: { url: string }) {
  const { bridge } = useHostLink()
  const open = useCallback(() => void bridge?.openLink(url), [bridge, url])
  return (
    <Button size="sm" variant="ghost" onClick={open}>
      <FormattedMessage {...messages.openInEditor} />
    </Button>
  )
}

function FullscreenButton() {
  const { requestDisplayMode } = useHostLink()
  const enter = useCallback(
    () => void requestDisplayMode('fullscreen'),
    [requestDisplayMode],
  )
  return (
    <Button size="sm" variant="ghost" onClick={enter}>
      <FormattedMessage {...messages.fullscreen} />
    </Button>
  )
}

function Actions({ target }: { target: RenderTarget }) {
  const { hostContext } = useHostSignals()
  const canFullscreen =
    hostContext.availableDisplayModes?.includes('fullscreen') ?? false
  return (
    <>
      {target.kind !== 'component' && <EditorLink url={target.editorUrl} />}
      {canFullscreen && <FullscreenButton />}
    </>
  )
}

export interface InlineCanvasViewProps {
  preview: PreviewState
}

/** The page at desktop width on a pan/zoom canvas, fitted into the chat's box. */
export function InlineCanvasView({ preview }: InlineCanvasViewProps) {
  const canvasRef = useRef<InfiniteCanvasRef>(null)
  const canvas = useInlineCanvas(canvasRef)
  const viewportPadding = useMemo(
    () => ({ top: canvas.toolbarHeight }),
    [canvas.toolbarHeight],
  )
  const pageStyle = useMemo(
    () => ({ width: VIEWPORT_WIDTH, height: canvas.contentHeight ?? 0 }),
    [canvas.contentHeight],
  )

  return (
    <div ref={canvas.rootRef} className={styles['inline']}>
      <Topbar
        ref={canvas.topbarRef}
        menubar={
          <>
            <Text variant="secondary">{preview.target.name}</Text>
            <DeletedBadge {...preview} />
          </>
        }
        actions={
          <CanvasControls
            preview={preview}
            onReset={canvas.reset}
            onFit={canvas.fit}
          />
        }
        trailing={<Actions target={preview.target} />}
      />
      <div className={styles['topbarArea']}>
        <PreviewBody preview={preview}>
          {(document) => (
            <InfiniteCanvas
              ref={canvasRef}
              minZoom={MIN_ZOOM}
              viewportPadding={viewportPadding}
            >
              <div className={styles['page']} style={pageStyle}>
                <IFrame rootClassName={styles['frameRoot']}>
                  <div ref={canvas.contentRef}>
                    <DocumentContent
                      document={document}
                      onReadyChange={canvas.setReady}
                      onErrorChange={preview.onRenderError}
                    />
                  </div>
                </IFrame>
              </div>
            </InfiniteCanvas>
          )}
        </PreviewBody>
      </div>
    </div>
  )
}
