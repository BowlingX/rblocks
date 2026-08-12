'use client'

import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  memo,
  useEffect,
  useRef,
} from 'react'

import { cx } from 'cva'

import { IFrame } from '#frame'

import { useEditorStore } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { useActiveDocument } from '../use-active-document.js'
import cssStyles from './editor-iframe.module.css'
import { IframeIdProvider } from './iframe-id-context.js'
import { useAutoResize } from './use-auto-resize.js'
import { useGestureForwarding } from './use-gesture-forwarding.js'
import { useIframeReveal } from './use-iframe-reveal.js'

interface EditorIframeProps extends Omit<
  HTMLAttributes<HTMLIFrameElement>,
  'className' | 'onLoad'
> {
  id: string
  children: ReactNode
  style?: CSSProperties
  className?: string
  /**
   * Called when the iframe reveals: content loaded and layout settled, the
   * moment `data-ready` flips true.
   */
  onRevealed?: () => void
}

export const EditorIframe = memo(function EditorIframe({
  id,
  children,
  style,
  className,
  onRevealed,
  ...rest
}: EditorIframeProps) {
  const registerIframe = useEditorStore((s) => s.registerIframe)
  const unregisterIframe = useEditorStore((s) => s.unregisterIframe)
  const interactive = useRichTextEditingStore(
    (s) => s.isEditing && s.iframeId === id,
  )
  const { doc, loading } = useActiveDocument()

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const revealed = useIframeReveal(iframeRef, doc?.ydoc.guid ?? null, loading)

  const onRevealedRef = useRef(onRevealed)
  useEffect(() => {
    onRevealedRef.current = onRevealed
  })

  useEffect(() => {
    if (revealed) onRevealedRef.current?.()
  }, [revealed])

  useEffect(() => {
    registerIframe({ id, iframeRef })
    return () => unregisterIframe(id)
  }, [id, registerIframe, unregisterIframe])

  useAutoResize(id, iframeRef, containerRef)
  useGestureForwarding(iframeRef, interactive)

  return (
    <div
      ref={containerRef}
      className={cx(cssStyles['container'], className)}
      style={style}
      data-ready={revealed}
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
