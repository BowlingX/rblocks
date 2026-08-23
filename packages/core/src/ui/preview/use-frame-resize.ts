'use client'

import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { PreviewSize } from './preview-store.js'

export type FrameResizeEdge = 'left' | 'right' | 'bottom'

export interface FrameHandleInteraction {
  onPointerDown: (e: React.PointerEvent) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  style: React.CSSProperties
}

const KEYBOARD_STEP = 10

const EDGE_KEY_DIRECTIONS: Record<FrameResizeEdge, Record<string, 1 | -1>> = {
  left: { ArrowLeft: 1, ArrowRight: -1 },
  right: { ArrowRight: 1, ArrowLeft: -1 },
  bottom: { ArrowDown: 1, ArrowUp: -1 },
}

interface UseFrameResizeOptions {
  size: PreviewSize
  onSizeChange: (size: PreviewSize) => void
}

export function useFrameResize(options: UseFrameResizeOptions) {
  const [isResizing, setIsResizing] = useState(false)

  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  const startResize = useCallback(
    (edge: FrameResizeEdge, e: React.PointerEvent) => {
      e.preventDefault()
      const start = {
        x: e.clientX,
        y: e.clientY,
        ...optionsRef.current.size,
      }
      const controller = new AbortController()
      const { signal } = controller
      setIsResizing(true)

      const finish = () => {
        setIsResizing(false)
        controller.abort()
      }

      document.addEventListener(
        'pointermove',
        (event) => {
          const { onSizeChange } = optionsRef.current
          if (edge === 'bottom') {
            const dy = event.clientY - start.y
            onSizeChange({ width: start.width, height: start.height + dy })
          } else {
            const dx = event.clientX - start.x
            const delta = dx * (edge === 'right' ? 2 : -2)
            onSizeChange({ width: start.width + delta, height: start.height })
          }
        },
        { signal },
      )

      document.addEventListener('pointerup', finish, { signal })

      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          optionsRef.current.onSizeChange({
            width: start.width,
            height: start.height,
          })
          finish()
        },
        { signal, capture: true },
      )
    },
    [],
  )

  const resizeByKey = useCallback(
    (edge: FrameResizeEdge, e: React.KeyboardEvent) => {
      const direction = EDGE_KEY_DIRECTIONS[edge][e.key]
      if (!direction) return
      e.preventDefault()
      const { size, onSizeChange } = optionsRef.current
      const delta = direction * KEYBOARD_STEP
      if (edge === 'bottom') {
        onSizeChange({ width: size.width, height: size.height + delta })
      } else {
        onSizeChange({ width: size.width + delta, height: size.height })
      }
    },
    [],
  )

  const getHandleProps = useCallback(
    (edge: FrameResizeEdge): FrameHandleInteraction => ({
      onPointerDown: (e: React.PointerEvent) => startResize(edge, e),
      onKeyDown: (e: React.KeyboardEvent) => resizeByKey(edge, e),
      style: {
        cursor: edge === 'bottom' ? 'row-resize' : 'col-resize',
        touchAction: 'none',
      },
    }),
    [startResize, resizeByKey],
  )

  return { isResizing, getHandleProps }
}
