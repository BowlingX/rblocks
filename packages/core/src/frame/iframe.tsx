'use client'

import type React from 'react'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'

import { cx } from 'cva'
import { createPortal } from 'react-dom'

import {
  type RenderSurface,
  RenderSurfaceContext,
} from '#cms/renderer/render-surface.js'
import { useOptionalTheme, useResolvedColorScheme } from '#ui/theme'
import { reportPresses } from '#utils/frame-press.js'
import { mergeRefs } from '#utils/merge-refs.js'

import styles from './iframe.module.css'
import { whenSrcdocCommitted } from './srcdoc.js'
import { useSyncWindowHeadNodes } from './sync.js'
import {
  useFrameDirection,
  useFrameRoot,
  useFrameSizing,
} from './use-frame-root.js'

interface IFrameProps extends React.PropsWithChildren<
  React.HTMLAttributes<HTMLIFrameElement>
> {
  /** Called when the iframe document body is ready for content */
  onLoad?: () => void
  ref?: React.Ref<HTMLIFrameElement>
  /**
   * When true, the iframe accepts native pointer events (used for in-iframe
   * editing). When false (default), events fall through to the parent canvas
   * via the event blocker overlay.
   */
  interactive?: boolean
  /**
   * Keeps the iframe's content out of focus and the accessibility tree; by
   * default while the frame is not interactive. Pointer events follow
   * `interactive` alone.
   */
  inert?: boolean
  /** Allows native scrolling inside the iframe (canvas frames hide scrollbars). */
  scrollable?: boolean
  /** Additional class for the wrapper element around the iframe. */
  rootClassName?: string
  /** What the frame renders on, for `useRenderSurface` and the `data-rblocks-surface` attribute of its `<html>`. */
  surface: RenderSurface
  /** For a frame sized to its content: the height of the viewport it stands for, given to the content as `--rblocks-viewport-height`. */
  viewportHeight?: number
}

/** Follows the ThemeProvider's resolved color scheme and preset. */
function useThemedFrameRoot(
  mountNode: HTMLElement | null,
  surface: RenderSurface,
) {
  const dark = useResolvedColorScheme() === 'dark'
  const colorScheme = useOptionalTheme()?.colorScheme ?? 'default'
  useFrameRoot(mountNode, { surface, dark, colorScheme })
}

function useIframeMountNode(
  frameRef: React.RefObject<HTMLIFrameElement | null>,
  onLoad: (() => void) | undefined,
) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)
  const loaded = useEffectEvent(() => onLoad?.())

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe) return
    const controller = new AbortController()

    const sync = () => {
      const body = iframe.contentDocument?.body
      if (!body) return
      setMountNode(body)
      loaded()
    }

    whenSrcdocCommitted(iframe, sync, controller.signal)
    return () => controller.abort()
  }, [frameRef])

  return mountNode
}

interface IFramePortalProps {
  mountNode: HTMLElement | null
  children: React.ReactNode
}

function IFramePortal({ mountNode, children }: IFramePortalProps) {
  if (!mountNode?.ownerDocument.defaultView) return null
  return createPortal(children, mountNode)
}

function EventBlocker({ visible }: { visible: boolean }) {
  if (!visible) return null
  return <div className={styles['eventBlocker']} aria-hidden="true" />
}

function framePresentation(
  interactive: boolean,
  scrollable: boolean,
  className: string | undefined,
) {
  return {
    className: cx(
      styles['frame'],
      interactive && styles['interactive'],
      className,
    ),
    // Deprecated, but still the only reliable way to hide scrollbars
    // here; scrollbar-width: none has no effect.
    scrolling: scrollable ? undefined : 'no',
  }
}

export function IFrame({
  children,
  onLoad,
  ref,
  interactive = false,
  inert = !interactive,
  scrollable = false,
  className,
  rootClassName,
  surface,
  viewportHeight,
  ...props
}: IFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stableRef = useMemo(() => mergeRefs(frameRef, ref), [ref])
  const stylesReady = useSyncWindowHeadNodes(
    frameRef,
    'style, link[rel="stylesheet"]',
  )
  const mountNode = useIframeMountNode(frameRef, onLoad)
  useThemedFrameRoot(mountNode, surface)
  useFrameDirection(mountNode, props.dir)
  useFrameSizing(mountNode, { viewportHeight, scrollable })
  useEffect(
    () => (mountNode ? reportPresses(mountNode.ownerDocument) : undefined),
    [mountNode],
  )

  return (
    <div className={cx(styles['root'], rootClassName)}>
      {/* oxlint-disable-next-line react/iframe-missing-sandbox, react-doctor/iframe-missing-sandbox -- srcdoc frame that only hosts content portaled from this realm; a sandbox without allow-scripts keeps canvases from painting */}
      <iframe
        inert={inert}
        title="document preview"
        srcDoc="<!DOCTYPE html>"
        {...props}
        {...framePresentation(interactive, scrollable, className)}
        ref={stableRef}
      >
        <IFramePortal mountNode={stylesReady ? mountNode : null}>
          <RenderSurfaceContext value={surface}>
            {children}
          </RenderSurfaceContext>
        </IFramePortal>
      </iframe>
      <EventBlocker visible={!interactive} />
    </div>
  )
}
