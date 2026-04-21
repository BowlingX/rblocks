'use client'

import {
  type CSSProperties,
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { clsx } from 'clsx'
import { createPortal } from 'react-dom'

import { useSyncWindowHeadNodes } from '#frame'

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
  const contentObserverRef = useRef<ResizeObserver | null>(null)
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)
  const [containerSize, setContainerSize] = useState<{
    width: number
    height: number
  } | null>(null)
  const [contentHeight, setContentHeight] = useState<number | null>(null)

  useSyncWindowHeadNodes(iframeRef, 'style, link[rel="stylesheet"]')

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const controller = new AbortController()

    const setup = () => {
      const doc = iframe.contentWindow?.document
      if (!doc?.body) return

      const lang = document.documentElement.lang
      if (lang) doc.documentElement.lang = lang

      doc.documentElement.style.colorScheme = colorScheme
      doc.body.style.margin = '0'
      setMountNode(doc.body)
    }

    setup()
    iframe.addEventListener('load', setup, { signal: controller.signal })
    return () => controller.abort()
  }, [colorScheme])

  useEffect(() => {
    const doc = iframeRef.current?.contentWindow?.document
    if (doc) {
      doc.documentElement.style.colorScheme = colorScheme
    }
  }, [colorScheme])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setContainerSize({ width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  const contentRefCallback = useCallback((el: HTMLDivElement | null) => {
    if (contentObserverRef.current) {
      contentObserverRef.current.disconnect()
      contentObserverRef.current = null
    }

    if (!el) return

    const observer = new ResizeObserver(([entry]) => {
      setContentHeight(entry!.contentRect.height)
    })
    observer.observe(el)
    contentObserverRef.current = observer
  }, [])

  useEffect(() => {
    return () => contentObserverRef.current?.disconnect()
  }, [])

  const transform = useMemo(() => {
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
  }, [containerSize, contentHeight, viewportWidth])

  const ready = transform != null

  const frameStyle = useMemo<CSSProperties>(
    () =>
      ready
        ? {
            width: viewportWidth,
            height: contentHeight ?? 0,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }
        : { visibility: 'hidden' },
    [ready, viewportWidth, contentHeight, transform],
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
      className={clsx(styles['root'], className)}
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
