'use client'

import { type RefObject, useEffect, useRef } from 'react'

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

  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const handleEscape = (win: Window) => {
      const { fullscreen, onExitFullscreen, onEscape } = optionsRef.current
      if (fullscreen) {
        onExitFullscreen()
        return
      }
      if (!isEditingText(win.document)) onEscape?.()
    }

    const cycleDevice = (e: KeyboardEvent) => {
      const { onNextDevice, onPreviousDevice } = optionsRef.current
      e.preventDefault()
      if (e.key === '.') {
        onNextDevice()
      } else {
        onPreviousDevice()
      }
    }

    const bind = (win: Window) => {
      win.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape') {
            handleEscape(win)
          } else if (isCycleShortcut(e) && !isEditingText(win.document)) {
            cycleDevice(e)
          }
        },
        { signal },
      )
    }

    bind(window)
    const frameWindow = frameRef.current?.contentWindow
    if (frameWindow) bind(frameWindow)

    return () => controller.abort()
  }, [frameRef, frameEpoch])
}
