'use client'

import { type RefObject, useEffect } from 'react'

import { createGrowthGuard } from './content-height.js'
import * as iframeLayoutObserver from './iframe-observer.js'
import { whenSrcdocCommitted } from './srcdoc.js'

function setHeight(container: HTMLElement | null, height: number) {
  const value = `${height}px`
  if (container && container.style.height !== value) {
    container.style.height = value
  }
}

/**
 * Keeps the container as high as the frame's content. Another width measures it
 * from the viewport's height, where content as high as its frame adds nothing.
 */
export function useAutoResize(
  id: string,
  iframeRef: RefObject<HTMLIFrameElement | null>,
  containerRef: RefObject<HTMLDivElement | null>,
  viewportHeight: number,
) {
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    let guard: ReturnType<typeof createGrowthGuard>
    let width = -1

    const syncHeight = (domChanged: boolean) => {
      const body = iframe.contentDocument?.body
      if (!body) return
      const container = containerRef.current
      if (width === iframe.clientWidth) {
        setHeight(container, guard.follow(body.scrollHeight, domChanged))
        return
      }
      width = iframe.clientWidth
      setHeight(container, viewportHeight)
      setHeight(container, guard.restart(body.scrollHeight))
    }

    const setup = () => {
      guard = createGrowthGuard(viewportHeight)
      iframeLayoutObserver.startObserving(id, iframe)
      iframeLayoutObserver.subscribe(id, syncHeight, { phase: 'size' })
      syncHeight(true)
    }

    const controller = new AbortController()
    whenSrcdocCommitted(iframe, setup, controller.signal)

    return () => {
      controller.abort()
      iframeLayoutObserver.unsubscribe(id, syncHeight)
      iframeLayoutObserver.stopObserving(id)
    }
  }, [id, iframeRef, containerRef, viewportHeight])
}
