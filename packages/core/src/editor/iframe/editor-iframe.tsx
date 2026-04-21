'use client'

import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  memo,
  useEffect,
  useRef,
} from 'react'

import { clsx } from 'clsx'

import { IFrame } from '#frame'

import * as iframeLayoutObserver from '../iframe-observer.js'
import { useEditorStore } from '../store.js'
import cssStyles from './editor-iframe.module.css'

interface EditorIframeProps extends Omit<
  HTMLAttributes<HTMLIFrameElement>,
  'className' | 'onLoad'
> {
  id: string
  children: ReactNode
  style?: CSSProperties
  className?: string
}

export const EditorIframe = memo(function EditorIframe({
  id,
  children,
  style,
  className,
  ...rest
}: EditorIframeProps) {
  const registerIframe = useEditorStore((s) => s.registerIframe)
  const unregisterIframe = useEditorStore((s) => s.unregisterIframe)

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Register iframe on mount
  useEffect(() => {
    registerIframe({ id, iframeRef })
    return () => unregisterIframe(id)
  }, [id, registerIframe, unregisterIframe])

  // Start centralized layout observer and subscribe for auto-resize
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const syncHeight = () => {
      const iframeDoc = iframe.contentWindow?.document
      if (iframeDoc?.body && containerRef.current) {
        const height = iframeDoc.body.scrollHeight
        iframe.style.height = `${height}px`
        containerRef.current.style.height = `${height}px`
      }
    }

    const setup = () => {
      // startObserving preserves existing subscribers across re-starts
      iframeLayoutObserver.startObserving(id, iframe)
      iframeLayoutObserver.subscribe(id, syncHeight)
      syncHeight()
    }

    const controller = new AbortController()

    // Initial setup
    setup()

    // Re-setup when iframe loads (e.g., when srcDoc triggers a reload)
    iframe.addEventListener('load', setup, { signal: controller.signal })

    return () => {
      controller.abort()
      iframeLayoutObserver.unsubscribe(id, syncHeight)
      iframeLayoutObserver.stopObserving(id)
    }
  }, [id])

  return (
    <div
      ref={containerRef}
      className={clsx(cssStyles['container'], className)}
      style={style}
    >
      <IFrame ref={iframeRef} className={cssStyles['iframe']} {...rest}>
        {children}
      </IFrame>
    </div>
  )
})
