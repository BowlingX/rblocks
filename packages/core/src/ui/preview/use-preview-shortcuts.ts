'use client'

import { type RefObject, useEffect, useEffectEvent } from 'react'

import { matchesShortcut, shortcuts } from '#ui/shortcuts'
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

export function usePreviewShortcuts(options: UsePreviewShortcutsOptions) {
  const { frameRef, frameEpoch } = options

  const onKeydown = useEffectEvent((win: Window, e: KeyboardEvent) => {
    if (matchesShortcut(shortcuts.exitPreview, e)) {
      if (options.fullscreen) {
        options.onExitFullscreen()
      } else if (!isEditingText(win.document)) {
        options.onEscape?.()
      }
      return
    }
    if (isEditingText(win.document)) return
    if (matchesShortcut(shortcuts.nextDevice, e)) {
      e.preventDefault()
      options.onNextDevice()
    } else if (matchesShortcut(shortcuts.previousDevice, e)) {
      e.preventDefault()
      options.onPreviousDevice()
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
