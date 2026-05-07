'use client'

import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
  memo,
  useEffect,
  useRef,
} from 'react'

import { clsx } from 'clsx'

import { IFrame } from '#frame'
import { useCanvasControls } from '#ui/canvas'

import * as iframeLayoutObserver from '../iframe-observer.js'
import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { useEditorStore } from '../store.js'
import { getScale } from '../utils.js'
import cssStyles from './editor-iframe.module.css'
import { IframeIdProvider } from './iframe-id-context.js'

interface EditorIframeProps extends Omit<
  HTMLAttributes<HTMLIFrameElement>,
  'className' | 'onLoad'
> {
  id: string
  children: ReactNode
  style?: CSSProperties
  className?: string
}

function useGestureForwarding(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  interactive: boolean,
) {
  const { attachGestureListeners } = useCanvasControls()
  useEffect(() => {
    if (!interactive) return
    const iframe = iframeRef.current
    const iframeDoc = iframe?.contentDocument
    if (!iframe || !iframeDoc) return

    const translateClient = (clientX: number, clientY: number) => {
      const iframeRect = iframe.getBoundingClientRect()
      const transformedElementRef =
        useEditorStore.getState().transformedElementRef
      const scale = transformedElementRef ? getScale(transformedElementRef) : 1
      return {
        x: iframeRect.left + clientX * scale,
        y: iframeRect.top + clientY * scale,
      }
    }
    return attachGestureListeners(iframeDoc, translateClient)
  }, [iframeRef, interactive, attachGestureListeners])
}

function useAutoResize(
  id: string,
  iframeRef: RefObject<HTMLIFrameElement | null>,
  containerRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const syncHeight = () => {
      const body = iframe.contentDocument?.body
      const container = containerRef.current
      if (!body || !container) return
      const height = `${body.scrollHeight}px`
      iframe.style.height = height
      container.style.height = height
    }

    const setup = () => {
      iframeLayoutObserver.startObserving(id, iframe)
      iframeLayoutObserver.subscribe(id, syncHeight)
      syncHeight()
    }

    const controller = new AbortController()
    setup()
    iframe.addEventListener('load', setup, { signal: controller.signal })

    return () => {
      controller.abort()
      iframeLayoutObserver.unsubscribe(id, syncHeight)
      iframeLayoutObserver.stopObserving(id)
    }
  }, [id, iframeRef, containerRef])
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
  const interactive = useRichTextEditingStore(
    (s) => s.isEditing && s.iframeId === id,
  )

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    registerIframe({ id, iframeRef })
    return () => unregisterIframe(id)
  }, [id, registerIframe, unregisterIframe])

  useAutoResize(id, iframeRef, containerRef)
  useGestureForwarding(iframeRef, interactive)

  return (
    <div
      ref={containerRef}
      className={clsx(cssStyles['container'], className)}
      style={style}
    >
      <IFrame
        ref={iframeRef}
        className={cssStyles['iframe']}
        interactive={interactive}
        {...rest}
      >
        <IframeIdProvider value={id}>{children}</IframeIdProvider>
      </IFrame>
    </div>
  )
})
