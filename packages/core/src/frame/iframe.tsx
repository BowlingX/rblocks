'use client'

import type React from 'react'
import { useEffect, useRef, useState } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { cx } from 'cva'
import { createPortal } from 'react-dom'

import { useResolvedColorScheme } from '#ui/theme'
import { mergeRefs } from '#utils/merge-refs.js'

import styles from './iframe.module.css'
import { whenSrcdocCommitted } from './srcdoc.js'
import { useSyncWindowHeadNodes } from './sync.js'
import { useInteractionSignal } from './use-interaction-signal.js'
import { useNavigationLock } from './use-navigation-lock.js'

// No allow-scripts: children are portaled in from the parent realm.
export const FRAME_SANDBOX = 'allow-same-origin allow-forms'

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
  /** Called for each navigation of the frame document that was cancelled. */
  onBlockedNavigation?: () => void
  /** Called on pointer, keyboard and click interactions inside the frame document. */
  onInteraction?: () => void
}

function inheritParentLang(target: Document) {
  const lang = document.documentElement.lang
  if (lang) target.documentElement.lang = lang
}

export function applyColorScheme(root: HTMLElement, dark: boolean) {
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

/**
 * Mirrors the ThemeProvider's resolved color scheme onto the iframe's root
 * element as a `dark`/`light` class plus `color-scheme`, so canvas-rendered
 * components style dark mode with plain `.dark` selectors.
 */
function useMirrorColorScheme(mountNode: HTMLElement | null) {
  const scheme = useResolvedColorScheme()

  useIsoLayoutEffect(() => {
    const root = mountNode?.ownerDocument.documentElement
    if (!root) return
    applyColorScheme(root, scheme === 'dark')
  }, [mountNode, scheme])
}

function useIframeMountNode(
  frameRef: React.RefObject<HTMLIFrameElement | null>,
  onLoad: (() => void) | undefined,
) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe) return
    const controller = new AbortController()

    const sync = () => {
      const body = iframe.contentDocument?.body
      if (!body) return
      inheritParentLang(body.ownerDocument)
      setMountNode(body)
      onLoad?.()
    }

    whenSrcdocCommitted(iframe, sync, controller.signal)
    return () => controller.abort()
  }, [frameRef, onLoad])

  return mountNode
}

interface IFramePortalProps {
  mountNode: HTMLElement | null
  contentWindow: Window | null | undefined
  children: React.ReactNode
}

function IFramePortal({
  mountNode,
  contentWindow,
  children,
}: IFramePortalProps) {
  if (!mountNode || !contentWindow) return null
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
  onBlockedNavigation,
  onInteraction,
  ...props
}: IFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stylesReady = useSyncWindowHeadNodes(
    frameRef,
    'style, link[rel="stylesheet"]',
  )
  const mountNode = useIframeMountNode(frameRef, onLoad)
  useMirrorColorScheme(mountNode)
  useNavigationLock(mountNode, onBlockedNavigation)
  useInteractionSignal(mountNode, onInteraction)
  const contentWindow = frameRef.current?.contentWindow

  return (
    <div className={cx(styles['root'], rootClassName)}>
      <iframe
        inert={!interactive}
        title="document preview"
        srcDoc="<!DOCTYPE html>"
        sandbox={FRAME_SANDBOX}
        {...props}
        {...framePresentation(interactive, scrollable, className)}
        ref={mergeRefs(frameRef, ref)}
      >
        <IFramePortal
          mountNode={stylesReady ? mountNode : null}
          contentWindow={contentWindow}
        >
          {children}
        </IFramePortal>
      </iframe>
      <EventBlocker visible={!interactive} />
    </div>
  )
}
