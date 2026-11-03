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

import { cx } from 'cva'

import { VIEWPORT_HEIGHTS } from '#viewport'

import styles from './canvas-frame.module.css'
import { IframeIdProvider } from './iframe-id-context.js'
import * as iframeLayoutObserver from './iframe-observer.js'
import { IFrame } from './iframe.js'
import { useAutoResize } from './use-auto-resize.js'
import { useIframeReveal } from './use-iframe-reveal.js'

/** A canvas frame as hit-testing and measuring see it. */
export interface RegisteredIframe {
  id: string
  iframeRef: RefObject<HTMLIFrameElement | null>
}

export interface CanvasFrameProps extends Omit<
  HTMLAttributes<HTMLIFrameElement>,
  'className' | 'onLoad'
> {
  /** Names the frame for registration, layout notifications and `useIframeId` inside it. */
  id: string
  children: ReactNode
  style?: CSSProperties
  className?: string
  /** Key of the document shown; a new key hides the frame until its layout settles. */
  docKey: string | null
  /** Holds the reveal back while the document is still loading. */
  loading?: boolean
  /** Lets the frame take pointer events, for editing inside it. */
  interactive?: boolean
  /** Keeps the frame's content out of focus and the accessibility tree; by default while it is not interactive. */
  inert?: boolean
  /**
   * Called when the iframe reveals: content loaded and layout settled, the
   * moment `data-ready` flips true.
   */
  onRevealed?: () => void
  /** Height of the viewport the frame stands for, given to its content as `--rblocks-viewport-height`; desktop by default. */
  viewportHeight?: number
  /** Adds the frame to a hit-test surface and returns its removal; keep it stable. */
  register?: (frame: RegisteredIframe) => () => void
  /** The host's ref to the iframe element, used in place of the frame's own. */
  ref?: RefObject<HTMLIFrameElement | null>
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

/**
 * A frame on the canvas: sized to its content, revealed once its document has
 * settled, observed for layout changes and registered for hit-testing. Needs
 * no editor; the editor's `EditorIframe` and other hosts build on it.
 */
export const CanvasFrame = memo(function CanvasFrame({
  id,
  children,
  style,
  className,
  docKey,
  loading = false,
  interactive = false,
  onRevealed,
  viewportHeight = VIEWPORT_HEIGHTS.desktop,
  register,
  ref,
  ...rest
}: CanvasFrameProps) {
  const ownRef = useRef<HTMLIFrameElement>(null)
  const iframeRef = ref ?? ownRef
  const containerRef = useRef<HTMLDivElement>(null)

  const revealed = useIframeReveal(iframeRef, docKey, loading)
  useRevealEffects(id, revealed, onRevealed)
  useEffect(() => register?.({ id, iframeRef }), [id, iframeRef, register])
  useAutoResize(id, iframeRef, containerRef, viewportHeight)

  return (
    <div
      ref={containerRef}
      className={cx(styles['container'], className)}
      style={style}
      data-ready={revealed || undefined}
    >
      <IFrame
        ref={iframeRef}
        className={styles['iframe']}
        rootClassName={styles['frameRoot']}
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
