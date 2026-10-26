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

import { IFrame, useIframeReveal } from '#frame'
import { VIEWPORT_HEIGHTS } from '#ui/viewport-presets'

import { useEditorStore } from '../editor-store-context.js'
import * as iframeLayoutObserver from '../iframe-observer.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { useActiveDocument } from '../use-active-document.js'
import cssStyles from './editor-iframe.module.css'
import { IframeIdProvider } from './iframe-id-context.js'
import { useAutoResize } from './use-auto-resize.js'
import { useGestureForwarding } from './use-gesture-forwarding.js'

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
  /** Height of the viewport the frame stands for, given to its content as `--rblocks-viewport-height`; desktop by default. */
  viewportHeight?: number
}

function useRevealEffects(
  id: string,
  revealed: boolean,
  onRevealed: (() => void) | undefined,
) {
  const onRevealedRef = useRef(onRevealed)
  useEffect(() => {
    onRevealedRef.current = onRevealed
  })

  useEffect(() => {
    if (!revealed) return
    // Reveal is a layout event for overlays measuring the container.
    iframeLayoutObserver.notifySubscribers(id)
    onRevealedRef.current?.()
  }, [revealed, id])
}

export const EditorIframe = memo(function EditorIframe({
  id,
  children,
  style,
  className,
  onRevealed,
  viewportHeight = VIEWPORT_HEIGHTS.desktop,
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
  useRevealEffects(id, revealed, onRevealed)

  useEffect(() => {
    registerIframe({ id, iframeRef })
    return () => unregisterIframe(id)
  }, [id, registerIframe, unregisterIframe])

  useAutoResize(id, iframeRef, containerRef, viewportHeight)
  useGestureForwarding(iframeRef, interactive)

  return (
    <div
      ref={containerRef}
      className={cx(cssStyles['container'], className)}
      style={style}
      data-ready={revealed || undefined}
    >
      <IFrame
        ref={iframeRef}
        className={cssStyles['iframe']}
        rootClassName={cssStyles['frameRoot']}
        interactive={interactive}
        surface="canvas"
        viewportHeight={viewportHeight}
        {...rest}
      >
        <IframeIdProvider value={id}>{children}</IframeIdProvider>
      </IFrame>
    </div>
  )
})
