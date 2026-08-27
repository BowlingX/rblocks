'use client'

import { useCallback, useMemo, useRef } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { IFrame } from '@rblocks/core/frame'
import { Button } from '@rblocks/core/ui/button'
import { InfiniteCanvas, type InfiniteCanvasRef } from '@rblocks/core/ui/canvas'
import { TooltipIconButton } from '@rblocks/core/ui/icon-button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Text } from '@rblocks/core/ui/text'
import { RotateCcw, Scan } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { RenderTarget } from '#tools/render/target.js'

import { messages } from '../app.lang.js'
import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import { DocumentContent } from './document-content.js'
import { VIEWPORT_WIDTH } from './inline-size.js'
import { useInlineCanvas } from './use-inline-canvas.js'
import styles from './views.module.css'

interface CanvasControlsProps {
  onReset: () => void
  onFit: () => void
}

/** Reset returns to the initial, zoomed-in view; Fit shows the whole page. */
function CanvasControls({ onReset, onFit }: CanvasControlsProps) {
  const intl = useIntl()
  return (
    <>
      <TooltipIconButton
        label={intl.formatMessage(messages.resetView)}
        icon={<RotateCcw />}
        onClick={onReset}
      />
      <TooltipIconButton
        label={intl.formatMessage(messages.fitToView)}
        icon={<Scan />}
        onClick={onFit}
      />
    </>
  )
}

function Actions({ target }: { target: RenderTarget }) {
  const { bridge, requestDisplayMode } = useHostLink()
  const { hostContext } = useHostSignals()
  const canFullscreen =
    hostContext.availableDisplayModes?.includes('fullscreen') ?? false
  const editorUrl = target.editorUrl
  const openEditor = useCallback(() => {
    if (editorUrl) void bridge?.openLink(editorUrl)
  }, [bridge, editorUrl])
  const enterFullscreen = useCallback(() => {
    void requestDisplayMode('fullscreen')
  }, [requestDisplayMode])
  return (
    <>
      {editorUrl && (
        <Button size="sm" variant="ghost" onClick={openEditor}>
          <FormattedMessage {...messages.openInEditor} />
        </Button>
      )}
      {canFullscreen && (
        <Button size="sm" variant="ghost" onClick={enterFullscreen}>
          <FormattedMessage {...messages.fullscreen} />
        </Button>
      )}
    </>
  )
}

export interface InlineCanvasViewProps {
  target: RenderTarget
  document: StaticDocument
  onErrorChange: (failed: boolean) => void
}

/** The page at desktop width on a pan/zoom canvas, fitted into the chat's box. */
export function InlineCanvasView({
  target,
  document,
  onErrorChange,
}: InlineCanvasViewProps) {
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
        menubar={<Text variant="secondary">{target.name}</Text>}
        actions={<CanvasControls onReset={canvas.reset} onFit={canvas.fit} />}
        trailing={<Actions target={target} />}
      />
      <InfiniteCanvas
        ref={canvasRef}
        minZoom={0.05}
        viewportPadding={viewportPadding}
      >
        <div className={styles['page']} style={pageStyle}>
          <IFrame rootClassName={styles['frameRoot']}>
            <div ref={canvas.contentRef}>
              <DocumentContent
                document={document}
                onReadyChange={canvas.setReady}
                onErrorChange={onErrorChange}
              />
            </div>
          </IFrame>
        </div>
      </InfiniteCanvas>
    </div>
  )
}
