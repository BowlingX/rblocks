'use client'

import type React from 'react'
import {
  type CSSProperties,
  type PropsWithChildren,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'
import { Minimize } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IFrame, useIframeReveal } from '#frame'
import { IconButton } from '#ui/icon-button'
import { useContainerSize } from '#ui/shared/use-container-size.js'

import {
  useFrameGeometry,
  usePreviewStore,
  usePreviewStoreApi,
} from './preview-context.js'
import {
  type FrameGeometry,
  MAX_FRAME_WIDTH,
  MIN_FRAME_SIZE,
  type PreviewSize,
  selectFrameGeometry,
} from './preview-store.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { type FrameResizeEdge, useFrameResize } from './use-frame-resize.js'
import { usePreviewShortcuts } from './use-preview-shortcuts.js'

const handleClasses: Record<FrameResizeEdge, string | undefined> = {
  left: styles['handleLeft'],
  right: styles['handleRight'],
  bottom: styles['handleBottom'],
}

interface FrameResizeHandleProps {
  edge: FrameResizeEdge
  value: number
  min: number
  max: number
  label: string
  onPointerDown: (e: React.PointerEvent) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  onDoubleClick?: () => void
  style: CSSProperties
}

function FrameResizeHandle({
  edge,
  value,
  min,
  max,
  label,
  ...handleProps
}: FrameResizeHandleProps) {
  return (
    <div
      tabIndex={0}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
      role="slider"
      aria-orientation={edge === 'bottom' ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      className={cx(styles['handle'], handleClasses[edge])}
      {...handleProps}
    />
  )
}

interface FrameHandlesProps {
  geometry: FrameGeometry
  getHandleProps: ReturnType<typeof useFrameResize>['getHandleProps']
}

function FrameHandles({ geometry, getHandleProps }: FrameHandlesProps) {
  const intl = useIntl()
  const resetHeight = usePreviewStore((state) => state.resetHeight)
  const resizeWidth = intl.formatMessage(messages.resizeWidth)
  const maxWidth = geometry.maxWidth ?? MAX_FRAME_WIDTH
  return (
    <>
      <FrameResizeHandle
        edge="left"
        value={geometry.width}
        min={MIN_FRAME_SIZE}
        max={maxWidth}
        label={resizeWidth}
        {...getHandleProps('left')}
      />
      <FrameResizeHandle
        edge="right"
        value={geometry.width}
        min={MIN_FRAME_SIZE}
        max={maxWidth}
        label={resizeWidth}
        {...getHandleProps('right')}
      />
      <FrameResizeHandle
        edge="bottom"
        value={geometry.height ?? MIN_FRAME_SIZE}
        min={MIN_FRAME_SIZE}
        max={geometry.maxHeight ?? MAX_FRAME_WIDTH}
        label={intl.formatMessage(messages.resizeHeight)}
        onDoubleClick={resetHeight}
        {...getHandleProps('bottom')}
      />
    </>
  )
}

function ExitFullscreenButton() {
  const intl = useIntl()
  const setFullscreen = usePreviewStore((state) => state.setFullscreen)
  const handleClick = useCallback(() => {
    setFullscreen(false)
  }, [setFullscreen])
  return (
    <IconButton
      className={styles['exitFullscreen']}
      variant="secondary"
      aria-label={intl.formatMessage(messages.exitFullscreen)}
      onClick={handleClick}
    >
      <Minimize />
    </IconButton>
  )
}

function wrapperStyle(geometry: FrameGeometry): CSSProperties {
  return {
    inlineSize: geometry.width,
    blockSize: geometry.height ?? undefined,
  }
}

function areaState(fullscreen: boolean, isResizing: boolean) {
  return {
    'data-fullscreen': fullscreen || undefined,
    'data-resizing': isResizing || undefined,
  }
}

function useAvailableSizeSync(areaRef: React.RefObject<HTMLDivElement | null>) {
  const setAvailableSize = usePreviewStore((state) => state.setAvailableSize)
  const areaSize = useContainerSize(areaRef)

  useEffect(() => {
    if (!areaSize) return
    setAvailableSize({
      width: Math.round(areaSize.width),
      height: Math.round(areaSize.height),
    })
  }, [areaSize, setAvailableSize])
}

function useFrameShortcuts(
  frameRef: React.RefObject<HTMLIFrameElement | null>,
  onClose: (() => void) | undefined,
) {
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const setFullscreen = usePreviewStore((state) => state.setFullscreen)
  const nextDevice = usePreviewStore((state) => state.nextDevice)
  const previousDevice = usePreviewStore((state) => state.previousDevice)

  const [frameEpoch, setFrameEpoch] = useState(0)
  const handleFrameLoad = useCallback(() => {
    setFrameEpoch((epoch) => epoch + 1)
  }, [])
  const handleExitFullscreen = useCallback(() => {
    setFullscreen(false)
  }, [setFullscreen])

  usePreviewShortcuts({
    frameRef,
    frameEpoch,
    fullscreen,
    onNextDevice: nextDevice,
    onPreviousDevice: previousDevice,
    onExitFullscreen: handleExitFullscreen,
    onEscape: onClose,
  })

  return handleFrameLoad
}

function useFrameRevealState(
  frameRef: React.RefObject<HTMLIFrameElement | null>,
  revealKey: string | undefined,
  contentReady: boolean,
) {
  const frameKey = usePreviewStore((state) => state.frameKey)
  const revealed = useIframeReveal(
    frameRef,
    `${revealKey ?? ''}:${frameKey}`,
    !contentReady,
  )
  return { frameKey, revealedAttr: revealed || undefined }
}

function useFrameResizing(geometry: FrameGeometry) {
  const storeApi = usePreviewStoreApi()

  const handleSizeChange = useCallback(
    (size: PreviewSize) => {
      const state = storeApi.getState()
      const { maxWidth } = selectFrameGeometry(state)
      state.setWidth(
        maxWidth == null ? size.width : Math.min(size.width, maxWidth),
      )
      state.setHeight(size.height)
    },
    [storeApi],
  )

  const size = useMemo<PreviewSize>(
    () => ({
      width: geometry.width,
      height: geometry.height ?? MIN_FRAME_SIZE,
    }),
    [geometry.width, geometry.height],
  )

  return useFrameResize({ size, onSizeChange: handleSizeChange })
}

export interface PreviewFrameProps extends PropsWithChildren {
  className?: string
  /** Gates the reveal animation until the content has fully loaded. */
  contentReady?: boolean
  /** Identity of the shown content; changing it replays the reveal. */
  revealKey?: string
  /** Called on Escape outside fullscreen (fullscreen exits first). */
  onClose?: () => void
}

/**
 * Renders children inside an iframe at the selected viewport size with edge
 * resize handles, clamped to the available area. In fullscreen the iframe
 * simply fills the window; fullscreen uses `position: fixed`, so avoid
 * transformed ancestors and lower stacking contexts around the host.
 */
export function Frame({
  children,
  className,
  contentReady = true,
  revealKey,
  onClose,
}: PreviewFrameProps) {
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const geometry = useFrameGeometry()

  const areaRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  useAvailableSizeSync(areaRef)
  const handleFrameLoad = useFrameShortcuts(frameRef, onClose)
  const { isResizing, getHandleProps } = useFrameResizing(geometry)
  const { frameKey, revealedAttr } = useFrameRevealState(
    frameRef,
    revealKey,
    contentReady,
  )

  const frameStyle = useMemo(() => wrapperStyle(geometry), [geometry])

  return (
    <div
      ref={areaRef}
      data-blocks-preview-frame
      className={cx(styles['area'], className)}
      {...areaState(fullscreen, isResizing)}
    >
      <div
        className={styles['frameWrapper']}
        style={frameStyle}
        data-ready={revealedAttr}
      >
        <IFrame
          key={frameKey}
          ref={frameRef}
          interactive
          scrollable
          rootClassName={styles['frameRoot']}
          onLoad={handleFrameLoad}
        >
          {children}
        </IFrame>
        {!fullscreen && (
          <FrameHandles geometry={geometry} getHandleProps={getHandleProps} />
        )}
        {isResizing && <div className={styles['shield']} />}
      </div>
      {fullscreen && <ExitFullscreenButton />}
    </div>
  )
}
