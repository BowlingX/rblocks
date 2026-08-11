'use client'

import type React from 'react'
import { useCallback, useRef } from 'react'

import { prefersReducedMotion } from '#utils/reduced-motion.js'

import type { Transform } from './useCanvasGestures.js'

function lerp(start: number, end: number, t: number) {
  return start + (end - start) * t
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

  const animateTransform = useCallback(
    (target: Partial<Transform>, immediate = false, duration = 300) => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }

      if (immediate || (reducedMotion ?? prefersReducedMotion())) {
        setTransform((prev) => ({ ...prev, ...target }))
        return
      }

      const startTime = performance.now()
      const startTransform = { ...transformRef.current }

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime
        const progress = Math.min(elapsed / duration, 1)
        const eased = easeOutCubic(progress)

        setTransform({
          x:
            target.x === undefined
              ? startTransform.x
              : lerp(startTransform.x, target.x, eased),
          y:
            target.y === undefined
              ? startTransform.y
              : lerp(startTransform.y, target.y, eased),
          scale:
            target.scale === undefined
              ? startTransform.scale
              : lerp(startTransform.scale, target.scale, eased),
        })

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate)
        } else {
          animationRef.current = null
        }
      }

      animationRef.current = requestAnimationFrame(animate)
    },
    [setTransform, transformRef, reducedMotion],
  )

  const cancelAnimation = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
  }, [])

  return { animateTransform, cancelAnimation }
}
