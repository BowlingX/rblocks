'use client'

import type React from 'react'
import { useCallback, useRef } from 'react'

import { prefersReducedMotion } from '#utils/reduced-motion.js'

import type { Transform } from './useCanvasGestures.js'

function tween(start: number, end: number | undefined, t: number) {
  return end === undefined ? start : start + (end - start) * t
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3
}

interface UseCanvasAnimationOptions {
  transformRef: React.RefObject<Transform>
  setTransform: (
    transform: Transform | ((prev: Transform) => Transform),
  ) => void
  reducedMotion?: boolean
}

export function useCanvasAnimation({
  transformRef,
  setTransform,
  reducedMotion,
}: UseCanvasAnimationOptions) {
  const animationRef = useRef<number | null>(null)

  const cancelAnimation = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
  }, [])

  const animateTransform = useCallback(
    (target: Partial<Transform>, immediate = false, duration = 300) => {
      cancelAnimation()

      if (immediate || (reducedMotion ?? prefersReducedMotion())) {
        setTransform((prev) => ({ ...prev, ...target }))
        return
      }

      const startTime = performance.now()
      const start = { ...transformRef.current }

      const animate = (currentTime: number) => {
        const progress = Math.min((currentTime - startTime) / duration, 1)
        const eased = easeOutCubic(progress)
        setTransform({
          x: tween(start.x, target.x, eased),
          y: tween(start.y, target.y, eased),
          scale: tween(start.scale, target.scale, eased),
        })
        animationRef.current =
          progress < 1 ? requestAnimationFrame(animate) : null
      }

      animationRef.current = requestAnimationFrame(animate)
    },
    [setTransform, transformRef, reducedMotion, cancelAnimation],
  )

  return { animateTransform, cancelAnimation }
}
