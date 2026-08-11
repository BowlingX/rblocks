'use client'

import { type RefObject, useEffect } from 'react'

import { whenSrcdocCommitted } from '#frame'

import * as iframeLayoutObserver from '../iframe-observer.js'

export function useAutoResize(
  id: string,
  iframeRef: RefObject<HTMLIFrameElement | null>,
  containerRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    let lastHeight: string | null = null

    const readContentHeight = () => {
      const body = iframe.contentDocument?.body
      return body ? `${body.scrollHeight}px` : null
    }

    const syncHeight = () => {
      const height = readContentHeight()
      const container = containerRef.current
      if (!height || !container || height === lastHeight) return
      lastHeight = height
      iframe.style.height = height
      container.style.height = height
    }

    const setup = () => {
      lastHeight = null
      iframeLayoutObserver.startObserving(id, iframe)
      iframeLayoutObserver.subscribe(id, syncHeight, 'size')
      syncHeight()
    }

    const controller = new AbortController()
    whenSrcdocCommitted(iframe, setup, controller.signal)

    return () => {
      controller.abort()
      iframeLayoutObserver.unsubscribe(id, syncHeight)
      iframeLayoutObserver.stopObserving(id)
    }
  }, [id, iframeRef, containerRef])
}
