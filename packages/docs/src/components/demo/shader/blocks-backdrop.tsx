'use client'

import { useEffect, useRef, useState } from 'react'

import type { BackdropFrame } from './backdrop-runtime'
import type { Rgb } from './blocks-shader'

import { createBackdropRuntime } from './backdrop-runtime'
import { parseHexColor } from './blocks-shader'

const DEFAULT_ACCENT: Rgb = [0.486, 0.361, 1]
const DEFAULT_DENSITY = 14
const DEFAULT_INTENSITY = 0.9

const FALLBACK_CLASS =
  'pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-200 to-zinc-50 dark:from-zinc-950 dark:to-zinc-900'

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export interface BlocksBackdropProps {
  accent?: string
  density?: number
  intensity?: number
  dark?: boolean
}

export function BlocksBackdrop({
  accent,
  density,
  intensity,
  dark = false,
}: BlocksBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frameRef = useRef<BackdropFrame>({
    accent: DEFAULT_ACCENT,
    density: DEFAULT_DENSITY,
    intensity: DEFAULT_INTENSITY,
    dark: false,
  })
  const redrawRef = useRef<(() => void) | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    frameRef.current = {
      accent: parseHexColor(accent, DEFAULT_ACCENT),
      density: clamp(density ?? DEFAULT_DENSITY, 6, 28),
      intensity: clamp(intensity ?? DEFAULT_INTENSITY, 0, 1.2),
      dark,
    }
    redrawRef.current?.()
  }, [accent, density, intensity, dark])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const runtime = createBackdropRuntime(canvas, () => frameRef.current)
    if (!runtime) {
      // oxlint-disable-next-line react-doctor/no-initialize-state -- WebGL support is only known after creating the runtime on the mounted canvas
      setFailed(true)
      return
    }
    redrawRef.current = runtime.redraw
    return () => {
      redrawRef.current = null
      runtime.dispose()
    }
  }, [])

  if (failed) {
    return <div aria-hidden className={FALLBACK_CLASS} />
  }
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full"
    />
  )
}
