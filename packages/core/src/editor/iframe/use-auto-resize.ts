'use client'

import { type RefObject, useEffect } from 'react'

import * as iframeLayoutObserver from '../iframe-observer.js'

export function useAutoResize(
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
