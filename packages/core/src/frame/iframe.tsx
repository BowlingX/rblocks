'use client'

import type React from 'react'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useLayoutEffect,
} from 'react'

import { cx } from 'cva'
import { createPortal } from 'react-dom'

import { useOptionalTheme, useResolvedColorScheme } from '#ui/theme'
import { mergeRefs } from '#utils/merge-refs.js'

import { applyColorScheme } from './color-scheme.js'
import styles from './iframe.module.css'
import { whenSrcdocCommitted } from './srcdoc.js'
import { useSyncWindowHeadNodes } from './sync.js'

interface IFrameProps extends React.PropsWithChildren<
  React.HTMLAttributes<HTMLIFrameElement>
> {
  /** Called when the iframe document body is ready for content */
  onLoad?: () => void
  ref?: React.Ref<HTMLIFrameElement>
  /**
   * When true, the iframe accepts native pointer events (used for in-iframe
   * editing). When false (default), the iframe is `inert` and events fall
   * through to the parent canvas via the event blocker overlay.
   */
  interactive?: boolean
  /** Allows native scrolling inside the iframe (canvas frames hide scrollbars). */
  scrollable?: boolean
  /** Additional class for the wrapper element around the iframe. */
  rootClassName?: string
}

function inheritParentLang(target: Document) {
  const lang = document.documentElement.lang
  if (lang) target.documentElement.lang = lang
}

/**
 * Mirrors the ThemeProvider's resolved color scheme and preset onto the
 * iframe's root element as a `dark`/`light` class, `color-scheme` and
 * `data-color-scheme`, so canvas-rendered components style dark mode with
 * plain `.dark` selectors.
 */
function useMirrorColorScheme(mountNode: HTMLElement | null) {
  const scheme = useResolvedColorScheme()
  const colorScheme = useOptionalTheme()?.colorScheme ?? 'default'

  useLayoutEffect(() => {
    const root = mountNode?.ownerDocument.documentElement
    if (!root) return
    applyColorScheme(root, { dark: scheme === 'dark', colorScheme })
  }, [mountNode, scheme, colorScheme])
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
      inheritParentLang(body.ownerDocument)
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
  scrollable = false,
  className,
  rootClassName,
  ...props
}: IFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stylesReady = useSyncWindowHeadNodes(
    frameRef,
    'style, link[rel="stylesheet"]',
  )
  const mountNode = useIframeMountNode(frameRef, onLoad)
  useMirrorColorScheme(mountNode)

  return (
    <div className={cx(styles['root'], rootClassName)}>
      {/* oxlint-disable-next-line react/iframe-missing-sandbox, react-doctor/iframe-missing-sandbox -- srcdoc frame that only hosts content portaled from this realm; a sandbox without allow-scripts keeps canvases from painting */}
      <iframe
        inert={!interactive}
        title="document preview"
        srcDoc="<!DOCTYPE html>"
        {...props}
        {...framePresentation(interactive, scrollable, className)}
        ref={mergeRefs(frameRef, ref)}
      >
        <IFramePortal mountNode={stylesReady ? mountNode : null}>
          {children}
        </IFramePortal>
      </iframe>
      <EventBlocker visible={!interactive} />
    </div>
  )
}
