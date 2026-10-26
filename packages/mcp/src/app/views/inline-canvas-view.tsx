'use client'

import {
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import { IFrame } from '@rblocks/core/frame'
import { mergeRefs } from '@rblocks/core/internal/utils/merge-refs.js'
import { Button } from '@rblocks/core/ui/button'
import { InfiniteCanvas, type InfiniteCanvasRef } from '@rblocks/core/ui/canvas'
import { TooltipIconButton } from '@rblocks/core/ui/icon-button'
import { Topbar } from '@rblocks/core/ui/layout/topbar'
import { Text } from '@rblocks/core/ui/text'
import {
  VIEWPORT_HEIGHTS,
  VIEWPORT_WIDTHS,
} from '@rblocks/core/ui/viewport-presets'
import { RotateCcw, Scan } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { Capture, RenderTarget } from '#tools/render/target.js'

import type { PreviewState } from '../snapshot/use-preview.js'

import { messages } from '../app.lang.js'
import { useHostLink, useHostSignals } from '../bridge/host-provider.js'
import { usePreviewCapture } from '../capture/use-preview-capture.js'
import { DocumentContent } from './document-content.js'
import { MIN_ZOOM } from './inline-size.js'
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

interface InlineTopbarProps extends CanvasControlsProps {
  ref: RefObject<HTMLElement | null>
}

function InlineTopbar({ ref, preview, onReset, onFit }: InlineTopbarProps) {
  return (
    <Topbar
      ref={ref}
      menubar={
        <>
          <Text variant="secondary">{preview.target.name}</Text>
          <DeletedBadge {...preview} />
        </>
      }
      actions={
        <CanvasControls preview={preview} onReset={onReset} onFit={onFit} />
      }
      trailing={<Actions target={preview.target} />}
    />
  )
}

interface PageFrameProps {
  ref: Ref<HTMLDivElement>
  viewportHeight: number
  children: ReactNode
}

function PageFrame({ ref, viewportHeight, children }: PageFrameProps) {
  return (
    <IFrame
      rootClassName={styles['frameRoot']}
      surface="component-preview"
      viewportHeight={viewportHeight}
    >
      <div ref={ref}>{children}</div>
    </IFrame>
  )
}

export interface InlineCanvasViewProps {
  preview: PreviewState
  /** Set by screenshot_preview; kept from the tool result, since a refresh replaces the target */
  capture?: Capture | undefined
}

/** The page at its viewport width (desktop unless a screenshot asked otherwise) on a pan/zoom canvas, fitted into the chat's box. */
export function InlineCanvasView({ preview, capture }: InlineCanvasViewProps) {
  const canvasRef = useRef<InfiniteCanvasRef>(null)
  const viewport = capture?.viewport ?? 'desktop'
  const pageWidth = VIEWPORT_WIDTHS[viewport]
  const viewportHeight = VIEWPORT_HEIGHTS[viewport]
  const {
    rootRef,
    topbarRef,
    contentRef,
    viewportPadding,
    pageStyle,
    reset,
    fit,
    ready,
    setReady,
  } = useInlineCanvas(canvasRef, pageWidth, viewportHeight)
  const captureRef = usePreviewCapture(capture, ready)
  const pageRef = useMemo(
    () => mergeRefs<HTMLDivElement | null>(contentRef, captureRef),
    [contentRef, captureRef],
  )

  return (
    <div ref={rootRef} className={styles['inline']}>
      <InlineTopbar
        ref={topbarRef}
        preview={preview}
        onReset={reset}
        onFit={fit}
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
                <PageFrame ref={pageRef} viewportHeight={viewportHeight}>
                  <DocumentContent
                    document={document}
                    snapshot={preview.target.snapshot}
                    onReadyChange={setReady}
                    onError={preview.onRenderError}
                  />
                </PageFrame>
              </div>
            </InfiniteCanvas>
          )}
        </PreviewBody>
      </div>
    </div>
  )
}
