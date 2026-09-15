'use client'

import { type RefObject, useEffect, useEffectEvent } from 'react'

import { isEditingText } from '#utils/is-editing-text.js'

interface UsePreviewShortcutsOptions {
  frameRef: RefObject<HTMLIFrameElement | null>
  /** Increments whenever the iframe document (re)mounts, to re-bind listeners */
  frameEpoch: number
  fullscreen: boolean
  onNextDevice: () => void
  onPreviousDevice: () => void
  onExitFullscreen: () => void
  /** Escape outside fullscreen (fullscreen exits first). */
  onEscape?: () => void
}

function hasCycleModifiers(e: KeyboardEvent) {
  return (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey
}

function isCycleShortcut(e: KeyboardEvent) {
  return hasCycleModifiers(e) && (e.key === '.' || e.key === ',')
}

export function usePreviewShortcuts(options: UsePreviewShortcutsOptions) {
  const { frameRef, frameEpoch } = options

  const onKeydown = useEffectEvent((win: Window, e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (options.fullscreen) {
        options.onExitFullscreen()
      } else if (!isEditingText(win.document)) {
        options.onEscape?.()
      }
    } else if (isCycleShortcut(e) && !isEditingText(win.document)) {
      e.preventDefault()
      if (e.key === '.') {
        options.onNextDevice()
      } else {
        options.onPreviousDevice()
      }
    }
  })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const bind = (win: Window) => {
      win.addEventListener('keydown', (e) => onKeydown(win, e), { signal })
    }

    bind(window)
    const frameWindow = frameRef.current?.contentWindow
    if (frameWindow) bind(frameWindow)

    return () => controller.abort()
  }, [frameRef, frameEpoch])
}
