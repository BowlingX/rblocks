import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useCanvasAnimation } from '../useCanvasAnimation.js'

function setup(reducedMotion?: boolean) {
  const raf = vi.fn(() => 1)
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const transformRef = { current: { x: 0, y: 0, scale: 1 } }
  const setTransform = vi.fn()
  const { result } = renderHook(() =>
    useCanvasAnimation({ transformRef, setTransform, reducedMotion }),
  )
  return { result, setTransform, raf }
}

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches })),
  )
}

function appliedTransform(setTransform: ReturnType<typeof vi.fn>) {
  const [updater] = setTransform.mock.calls[0] as [
    (prev: { x: number; y: number; scale: number }) => unknown,
  ]
  return updater({ x: 0, y: 0, scale: 1 })
}

describe('useCanvasAnimation reduced motion', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('jumps straight to the target when reducedMotion is true', () => {
    const { result, setTransform, raf } = setup(true)

    result.current.animateTransform({ x: 100 })

    expect(raf).not.toHaveBeenCalled()
    expect(setTransform).toHaveBeenCalledTimes(1)
    expect(appliedTransform(setTransform)).toEqual({ x: 100, y: 0, scale: 1 })
  })

  it('detects prefers-reduced-motion when the prop is unset', () => {
    stubMatchMedia(true)
    const { result, setTransform, raf } = setup()

    result.current.animateTransform({ scale: 2 })

    expect(raf).not.toHaveBeenCalled()
    expect(setTransform).toHaveBeenCalledTimes(1)
    expect(appliedTransform(setTransform)).toEqual({ x: 0, y: 0, scale: 2 })
  })

  it('animates when the prop is unset and no preference is set', () => {
    stubMatchMedia(false)
    const { result, setTransform, raf } = setup()

    result.current.animateTransform({ x: 100 })

    expect(raf).toHaveBeenCalledTimes(1)
    expect(setTransform).not.toHaveBeenCalled()
  })

  it('animates when reducedMotion is false despite the media preference', () => {
    stubMatchMedia(true)
    const { result, setTransform, raf } = setup(false)

    result.current.animateTransform({ x: 100 })

    expect(raf).toHaveBeenCalledTimes(1)
    expect(setTransform).not.toHaveBeenCalled()
  })
})
