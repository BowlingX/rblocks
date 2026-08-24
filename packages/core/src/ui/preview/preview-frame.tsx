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
import { useAnimatedPreviewActions } from './use-animated-preview-actions.js'
import {
  type FrameHandleInteraction,
  type FrameResizeEdge,
  useFrameResize,
} from './use-frame-resize.js'
import { usePreviewShortcuts } from './use-preview-shortcuts.js'

const handleClasses: Record<FrameResizeEdge, string | undefined> = {
  left: styles['handleLeft'],
  right: styles['handleRight'],
  bottom: styles['handleBottom'],
}

function handleInteraction(
  disabled: boolean,
  handleProps: FrameHandleInteraction,
  onDoubleClick?: () => void,
) {
  if (disabled) return { tabIndex: -1, 'aria-disabled': true as const }
  return { tabIndex: 0, ...handleProps, onDoubleClick }
}

interface FrameResizeHandleProps {
  edge: FrameResizeEdge
  value: number
  min: number
  max: number
  label: string
  disabled: boolean
  handleProps: FrameHandleInteraction
  onDoubleClick?: () => void
}

function FrameResizeHandle({
  edge,
  value,
  min,
  max,
  label,
  disabled,
  handleProps,
  onDoubleClick,
}: FrameResizeHandleProps) {
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
      role="slider"
      aria-orientation={edge === 'bottom' ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      className={cx(styles['handle'], handleClasses[edge])}
      {...handleInteraction(disabled, handleProps, onDoubleClick)}
    />
  )
}

interface FrameHandlesProps {
  geometry: FrameGeometry
  getHandleProps: ReturnType<typeof useFrameResize>['getHandleProps']
  disabled: boolean
}

function FrameHandles({
  geometry,
  getHandleProps,
  disabled,
}: FrameHandlesProps) {
  const intl = useIntl()
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const resetHeight = usePreviewStore((state) => state.resetHeight)
  const resizeWidth = intl.formatMessage(messages.resizeWidth)
  const maxWidth = geometry.maxWidth ?? MAX_FRAME_WIDTH
  if (fullscreen) return null
  return (
    <>
      <FrameResizeHandle
        edge="left"
        value={geometry.width}
        min={MIN_FRAME_SIZE}
        max={maxWidth}
        label={resizeWidth}
        disabled={disabled}
        handleProps={getHandleProps('left')}
      />
      <FrameResizeHandle
        edge="right"
        value={geometry.width}
        min={MIN_FRAME_SIZE}
        max={maxWidth}
        label={resizeWidth}
        disabled={disabled}
        handleProps={getHandleProps('right')}
      />
      <FrameResizeHandle
        edge="bottom"
        value={geometry.height ?? MIN_FRAME_SIZE}
        min={MIN_FRAME_SIZE}
        max={geometry.maxHeight ?? MAX_FRAME_WIDTH}
        label={intl.formatMessage(messages.resizeHeight)}
        disabled={disabled}
        handleProps={getHandleProps('bottom')}
        onDoubleClick={resetHeight}
      />
    </>
  )
}

function ExitFullscreenButton() {
  const intl = useIntl()
  const { setFullscreen } = useAnimatedPreviewActions()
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

function areaState(fullscreen: boolean, isResizing: boolean, loading: boolean) {
  return {
    'data-fullscreen': fullscreen || undefined,
    'data-resizing': isResizing || undefined,
    'aria-busy': loading || undefined,
  }
}

function wrapperState(loading: boolean, revealedAttr: true | undefined) {
  return {
    'data-loading': loading || undefined,
    'data-ready': revealedAttr,
  }
}

interface FrameContentProps extends PropsWithChildren {
  loading: boolean
  revealed: boolean
  frameKey: number
  frameRef: React.RefObject<HTMLIFrameElement | null>
  onLoad: () => void
  onBlockedNavigation?: () => void
  onInteraction?: () => void
}

function FrameContent({
  loading,
  revealed,
  frameKey,
  frameRef,
  onLoad,
  onBlockedNavigation,
  onInteraction,
  children,
}: FrameContentProps) {
  return (
    <IFrame
      key={frameKey}
      ref={frameRef}
      interactive
      scrollable
      rootClassName={cx(
        styles['frameRoot'],
        revealed && styles['frameRootReady'],
      )}
      onLoad={onLoad}
      onBlockedNavigation={onBlockedNavigation}
      onInteraction={onInteraction}
    >
      {loading ? null : children}
    </IFrame>
  )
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
  const { setFullscreen, nextDevice, previousDevice } =
    useAnimatedPreviewActions()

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
  loading: boolean,
) {
  const frameKey = usePreviewStore((state) => state.frameKey)
  const revealed = useIframeReveal(
    frameRef,
    `${revealKey ?? ''}:${frameKey}`,
    !contentReady || loading,
  )
  return { frameKey, revealed, revealedAttr: revealed || undefined }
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
  /** Renders the sized chrome with disabled handles as a skeleton while content loads. */
  loading?: boolean
  /** Called for each navigation of the frame document that was cancelled. */
  onBlockedNavigation?: () => void
  /** Called on pointer, keyboard and click interactions inside the frame document. */
  onInteraction?: () => void
}

/**
 * Renders children inside an iframe at the selected viewport size with edge
 * resize handles, clamped to the available area. In fullscreen the iframe
 * simply fills the window; fullscreen uses `position: fixed`, so avoid
 * transformed ancestors and lower stacking contexts around the host.
 * Preset and fullscreen changes morph via a view transition named
 * `blocks-preview-frame`, so mount a single frame per document.
 */
export function Frame({
  children,
  className,
  contentReady = true,
  revealKey,
  onClose,
  loading = false,
  onBlockedNavigation,
  onInteraction,
}: PreviewFrameProps) {
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const geometry = useFrameGeometry()

  const areaRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  useAvailableSizeSync(areaRef)
  const handleFrameLoad = useFrameShortcuts(frameRef, onClose)
  const { isResizing, getHandleProps } = useFrameResizing(geometry)
  const { frameKey, revealed, revealedAttr } = useFrameRevealState(
    frameRef,
    revealKey,
    contentReady,
    loading,
  )

  const frameStyle = useMemo(
    () => (fullscreen ? undefined : wrapperStyle(geometry)),
    [fullscreen, geometry],
  )

  return (
    <div
      ref={areaRef}
      data-blocks-preview-frame
      className={cx(styles['area'], className)}
      {...areaState(fullscreen, isResizing, loading)}
    >
      <div
        className={styles['frameWrapper']}
        style={frameStyle}
        {...wrapperState(loading, revealedAttr)}
      >
        <FrameContent
          loading={loading}
          revealed={revealed}
          frameKey={frameKey}
          frameRef={frameRef}
          onLoad={handleFrameLoad}
          onBlockedNavigation={onBlockedNavigation}
          onInteraction={onInteraction}
        >
          {children}
        </FrameContent>
        <FrameHandles
          geometry={geometry}
          getHandleProps={getHandleProps}
          disabled={loading}
        />
        {isResizing && <div className={styles['shield']} />}
      </div>
      {fullscreen && <ExitFullscreenButton />}
    </div>
  )
}
