'use client'

import { type RefObject, useEffect, useRef, useState } from 'react'

const LAYOUT_SETTLE_FRAMES = 2
const LAYOUT_SETTLE_MAX_FRAMES = 60

function readContentHeight(iframe: HTMLIFrameElement | null) {
  const body = iframe?.contentDocument?.body
  return body?.childElementCount ? body.scrollHeight : null
}

export function useIframeReveal(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  docKey: string | null,
  loading: boolean,
) {
  const [readyKey, setReadyKey] = useState<string | null>()
  const loadedRef = useRef(false)
  const revealed = !loading && readyKey === docKey

  useEffect(() => {
    if (readyKey === docKey) return

    let frame = 0

    const revealWhenSettled = () => {
      if (loading) return

      let lastHeight = -1
      let stableFrames = 0
      let waited = 0

      const check = () => {
        const height = readContentHeight(iframeRef.current)
        if (height != null && height === lastHeight) {
          stableFrames += 1
        } else {
          stableFrames = 0
          lastHeight = height ?? -1
        }

        if (
          (height != null && stableFrames >= LAYOUT_SETTLE_FRAMES) ||
          waited >= LAYOUT_SETTLE_MAX_FRAMES
        ) {
          setReadyKey(docKey)
          return
        }

        waited += 1
        frame = requestAnimationFrame(check)
      }

      frame = requestAnimationFrame(check)
    }

    const controller = new AbortController()
    if (loadedRef.current) {
      revealWhenSettled()
    } else {
      iframeRef.current?.addEventListener(
        'load',
        () => {
          loadedRef.current = true
          revealWhenSettled()
        },
        { signal: controller.signal },
      )
    }

    return () => {
      cancelAnimationFrame(frame)
      controller.abort()
    }
  }, [iframeRef, docKey, loading, readyKey])

  return revealed
}
