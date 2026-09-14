'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'

import type { Transform } from '../geometry.js'

const SETTLE_DEBOUNCE_MS = 150

interface UseCameraTransformOptions {
  initialTransform: Transform
  onTransformStart?: () => void
  onTransformEnd?: () => void
  onScaleChange?: (scale: number) => void
}

function useCameraSurface(initialTransform: Transform) {
  const cameraRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const transformRef = useRef(initialTransform)
  const bakedScaleRef = useRef(1)
  const foldTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const applyCamera = useCallback(() => {
    const camera = cameraRef.current
    if (!camera) return
    const { x, y, scale } = transformRef.current
    camera.style.transform = `translate(${x}px, ${y}px) scale(${scale / bakedScaleRef.current})`
  }, [])

  const fold = useCallback(() => {
    const content = contentRef.current
    if (!content) return
    const { scale } = transformRef.current
    if (bakedScaleRef.current === scale) return
    bakedScaleRef.current = scale
    content.style.transform = `scale(${scale})`
    applyCamera()
  }, [applyCamera])

  const move = useCallback(
    (transform: Transform) => {
      transformRef.current = transform
      applyCamera()
      if (transform.scale === bakedScaleRef.current) return
      if (foldTimeoutRef.current) clearTimeout(foldTimeoutRef.current)
      foldTimeoutRef.current = setTimeout(() => {
        foldTimeoutRef.current = null
        fold()
      }, SETTLE_DEBOUNCE_MS)
    },
    [applyCamera, fold],
  )

  useEffect(
    () => () => {
      if (foldTimeoutRef.current) clearTimeout(foldTimeoutRef.current)
    },
    [],
  )

  return { cameraRef, contentRef, move, fold }
}

function useTransformActivity(
  onTransformStart: (() => void) | undefined,
  onTransformEnd: (() => void) | undefined,
) {
  const activeRef = useRef(false)
  const endTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const cancel = useCallback(() => {
    if (endTimeoutRef.current) clearTimeout(endTimeoutRef.current)
    endTimeoutRef.current = null
    activeRef.current = false
  }, [])

  const touch = useCallback(() => {
    if (!activeRef.current) {
      activeRef.current = true
      onTransformStart?.()
    }
    if (endTimeoutRef.current) clearTimeout(endTimeoutRef.current)
    endTimeoutRef.current = setTimeout(() => {
      endTimeoutRef.current = null
      activeRef.current = false
      onTransformEnd?.()
    }, SETTLE_DEBOUNCE_MS)
  }, [onTransformStart, onTransformEnd])

  useEffect(() => cancel, [cancel])

  return { touch, cancel }
}

/**
 * Writes gesture transforms straight to the camera element and folds settled
 * zoom into the content's own scale, reporting debounced transform start/end.
 */
export function useCameraTransform({
  initialTransform,
  onTransformStart,
  onTransformEnd,
  onScaleChange,
}: UseCameraTransformOptions) {
  const { cameraRef, contentRef, move, fold } =
    useCameraSurface(initialTransform)
  const { touch, cancel } = useTransformActivity(
    onTransformStart,
    onTransformEnd,
  )
  const dragModeRef = useRef(false)

  const onScaleChangeRef = useRef(onScaleChange)
  useIsoLayoutEffect(() => {
    onScaleChangeRef.current = onScaleChange
  }, [onScaleChange])

  const onGestureChange = useCallback(
    (transform: Transform, isDragging: boolean) => {
      if (!cameraRef.current) return
      move(transform)
      onScaleChangeRef.current?.(transform.scale)
      if (!isDragging && !dragModeRef.current) touch()
    },
    [cameraRef, move, touch],
  )

  const toggleDragMode = useCallback(
    (enabled: boolean) => {
      dragModeRef.current = enabled
      cancel()
      if (enabled) {
        onTransformStart?.()
      } else {
        fold()
        onTransformEnd?.()
      }
    },
    [cancel, fold, onTransformStart, onTransformEnd],
  )

  return { cameraRef, contentRef, onGestureChange, toggleDragMode }
}
