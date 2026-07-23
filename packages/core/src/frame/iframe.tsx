'use client'

import type React from 'react'
import { useEffect, useRef, useState } from 'react'

import { cx } from 'cva'
import { createPortal } from 'react-dom'

import { mergeRefs } from '#utils/merge-refs.js'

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
}

function inheritParentLang(target: Document) {
  const lang = document.documentElement.lang
  if (lang) target.documentElement.lang = lang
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

export function IFrame({
  children,
  onLoad,
  ref,
  interactive = false,
  className,
  ...props
}: IFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stylesReady = useSyncWindowHeadNodes(
    frameRef,
    'style, link[rel="stylesheet"]',
  )
  const mountNode = useIframeMountNode(frameRef, onLoad)
  const contentWindow = frameRef.current?.contentWindow

  return (
    <div className={styles['root']}>
      {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
      <iframe
        inert={!interactive}
        title="document preview"
        srcDoc="<!DOCTYPE html>"
        {...props}
        className={cx(
          styles['frame'],
          interactive && styles['interactive'],
          className,
        )}
        // This prop is deprecated, but the only way to remove potential scroll bars currently
        /* e.g., scrollbar-width: none; has no effect */
        scrolling="no"
        // TODO: Consider enabling `sandbox`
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
