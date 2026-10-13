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

function resizedBy(edge: FrameResizeEdge, size: PreviewSize, delta: number) {
  return edge === 'bottom'
    ? { width: size.width, height: size.height + delta }
    : { width: size.width + delta, height: size.height }
}

function pointerResize(
  edge: FrameResizeEdge,
  start: PreviewSize & { x: number; y: number },
  event: PointerEvent,
) {
  if (edge === 'bottom') return resizedBy(edge, start, event.clientY - start.y)
  const delta = (event.clientX - start.x) * (edge === 'right' ? 2 : -2)
  return resizedBy(edge, start, delta)
}

function resizeByKey(
  edge: FrameResizeEdge,
  e: React.KeyboardEvent,
  { size, onSizeChange }: UseFrameResizeOptions,
) {
  const direction = EDGE_KEY_DIRECTIONS[edge][e.key]
  if (!direction) return
  e.preventDefault()
  onSizeChange(resizedBy(edge, size, direction * KEYBOARD_STEP))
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
      const { width, height } = optionsRef.current.size
      const start = { x: e.clientX, y: e.clientY, width, height }
      const controller = new AbortController()
      const { signal } = controller
      setIsResizing(true)
      const finish = () => {
        setIsResizing(false)
        controller.abort()
      }

      document.addEventListener(
        'pointermove',
        (event) =>
          optionsRef.current.onSizeChange(pointerResize(edge, start, event)),
        { signal },
      )
      document.addEventListener('pointerup', finish, { signal })
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          optionsRef.current.onSizeChange({ width, height })
          finish()
        },
        { signal, capture: true },
      )
    },
    [],
  )

  const getHandleProps = useCallback(
    (edge: FrameResizeEdge): FrameHandleInteraction => ({
      onPointerDown: (e: React.PointerEvent) => startResize(edge, e),
      onKeyDown: (e: React.KeyboardEvent) =>
        resizeByKey(edge, e, optionsRef.current),
      style: {
        cursor: edge === 'bottom' ? 'row-resize' : 'col-resize',
        touchAction: 'none',
      },
    }),
    [startResize],
  )

  return { isResizing, getHandleProps }
}
