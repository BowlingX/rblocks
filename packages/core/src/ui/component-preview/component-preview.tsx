'use client'

import {
  type CSSProperties,
  type ComponentType,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'
import { createPortal } from 'react-dom'

import {
  applyColorScheme,
  useSyncWindowHeadNodes,
  whenSrcdocCommitted,
} from '#frame'
import { withViewTransition } from '#utils/view-transition.js'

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
  className?: string
  style?: CSSProperties
}

interface Size {
  width: number
  height: number
}

function usePreviewMountNode(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  colorScheme: 'light' | 'dark',
) {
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
      const doc = iframe.contentWindow?.document
      if (!doc?.body) return

      const lang = document.documentElement.lang
      if (lang) doc.documentElement.lang = lang

      applyColorScheme(doc.documentElement, colorScheme === 'dark')
      doc.body.style.margin = '0'

      setMountNode(doc.body)
    }

    whenSrcdocCommitted(iframe, setup, controller.signal)
    return () => controller.abort()
  }, [iframeRef, colorScheme])

  useEffect(() => {
    const doc = iframeRef.current?.contentWindow?.document
    if (doc) {
      withViewTransition(doc, () => {
        applyColorScheme(doc.documentElement, colorScheme === 'dark')
      })
    }
  }, [iframeRef, colorScheme])

  return stylesReady ? mountNode : null
}

function useContainerSize(containerRef: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState<Size | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setSize({ width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef])

  return size
}

function useContentHeight() {
  const observerRef = useRef<ResizeObserver | null>(null)
  const [height, setHeight] = useState<number | null>(null)

  const refCallback = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null

    if (!el) return

    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry!.contentRect.height)
    })
    observer.observe(el)
    observerRef.current = observer
  }, [])

  useEffect(() => {
    return () => observerRef.current?.disconnect()
  }, [])

  return [refCallback, height] as const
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
  className,
  style,
}: ComponentPreviewProps<TProps>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const mountNode = usePreviewMountNode(iframeRef, colorScheme)
  const containerSize = useContainerSize(containerRef)
  const [contentRefCallback, contentHeight] = useContentHeight()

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
      {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
      <iframe
        inert
        ref={iframeRef}
        title="component preview"
        className={styles['frame']}
        srcDoc="<!DOCTYPE html>"
        scrolling="no"
        style={frameStyle}
      />
      {mountNode &&
        iframeRef.current?.contentWindow &&
        createPortal(
          <div ref={contentRefCallback} style={portalStyle}>
            <Component {...data} />
          </div>,
          mountNode,
        )}
    </div>
  )
}

export type { ComponentPreviewProps }
