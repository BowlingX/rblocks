'use client'

import {
  type CSSProperties,
  type ComponentType,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'
import { createPortal } from 'react-dom'

import { RenderSurfaceContext } from '#cms/renderer/render-surface.js'
import {
  useFrameRoot,
  useFrameDirection,
  useFrameSizing,
  useSyncWindowHeadNodes,
  whenSrcdocCommitted,
} from '#frame'
import { type Size, useContainerSize } from '#ui/shared/use-container-size.js'
import { useContentHeight } from '#ui/shared/use-content-height.js'
import { useOptionalTheme } from '#ui/theme'
import { VIEWPORT_HEIGHTS } from '#viewport'

import styles from './component-preview.module.css'

interface ComponentPreviewProps<TProps extends Record<string, unknown>> {
  /** Color scheme applied inside the preview iframe */
  colorScheme?: 'light' | 'dark'
  /** The component to render */
  component: ComponentType<TProps>
  /** Props passed to the component */
  data: TProps
  /** Simulated viewport width in pixels */
  viewportWidth?: number
  /** Height of the simulated viewport in pixels, given to the component as `--rblocks-viewport-height` */
  viewportHeight?: number
  className?: string
  style?: CSSProperties
}

function usePreviewMountNode(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  colorScheme: 'light' | 'dark',
  viewportHeight: number,
) {
  const preset = useOptionalTheme()?.colorScheme ?? 'default'
  const stylesReady = useSyncWindowHeadNodes(
    iframeRef,
    'style, link[rel="stylesheet"]',
  )
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const controller = new AbortController()
    const setup = () => {
      const body = iframe.contentWindow?.document.body
      if (!body) return
      body.style.margin = '0'
      setMountNode(body)
    }

    whenSrcdocCommitted(iframe, setup, controller.signal)
    return () => controller.abort()
  }, [iframeRef])

  useFrameRoot(mountNode, {
    surface: 'component-preview',
    dark: colorScheme === 'dark',
    colorScheme: preset,
    transition: true,
  })
  useFrameDirection(mountNode)
  useFrameSizing(mountNode, { viewportHeight })

  return stylesReady ? mountNode : null
}

function fitTransform(
  containerSize: Size | null,
  contentHeight: number | null,
  viewportWidth: number,
) {
  if (!containerSize || contentHeight == null || contentHeight === 0)
    return null

  const scale = Math.min(
    containerSize.width / viewportWidth,
    containerSize.height / contentHeight,
    1,
  )
  const x = (containerSize.width - viewportWidth * scale) / 2
  const y = (containerSize.height - contentHeight * scale) / 2

  return { scale, x, y }
}

export function ComponentPreview<TProps extends Record<string, unknown>>({
  colorScheme = 'light',
  component: Component,
  data,
  viewportWidth = 1024,
  viewportHeight = VIEWPORT_HEIGHTS.desktop,
  className,
  style,
}: ComponentPreviewProps<TProps>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const mountNode = usePreviewMountNode(iframeRef, colorScheme, viewportHeight)
  const containerSize = useContainerSize(containerRef)
  const [contentRefCallback, contentHeight] = useContentHeight(viewportHeight)

  const transform = useMemo(
    () => fitTransform(containerSize, contentHeight, viewportWidth),
    [containerSize, contentHeight, viewportWidth],
  )

  const ready = transform != null

  const frameStyle = useMemo<CSSProperties>(
    () =>
      transform
        ? {
            width: viewportWidth,
            height: contentHeight ?? 0,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }
        : { visibility: 'hidden' },
    [viewportWidth, contentHeight, transform],
  )

  const rootStyle = useMemo<CSSProperties>(
    () => ({ ...style, opacity: ready ? 1 : 0 }),
    [style, ready],
  )

  const portalStyle = useMemo<CSSProperties>(
    () => ({ width: viewportWidth, overflow: 'hidden' }),
    [viewportWidth],
  )

  return (
    <div
      ref={containerRef}
      className={cx(styles['root'], className)}
      style={rootStyle}
    >
      {/* oxlint-disable-next-line react/iframe-missing-sandbox, react-doctor/iframe-missing-sandbox -- srcdoc frame that only hosts content portaled from this realm; a sandbox without allow-scripts keeps canvases from painting */}
      <iframe
        inert
        ref={iframeRef}
        title="component preview"
        className={styles['frame']}
        srcDoc="<!DOCTYPE html>"
        scrolling="no"
        style={frameStyle}
      />
      {mountNode?.ownerDocument.defaultView &&
        createPortal(
          <div ref={contentRefCallback} style={portalStyle}>
            <RenderSurfaceContext value="component-preview">
              <Component {...data} />
            </RenderSurfaceContext>
          </div>,
          mountNode,
        )}
    </div>
  )
}

export type { ComponentPreviewProps }
