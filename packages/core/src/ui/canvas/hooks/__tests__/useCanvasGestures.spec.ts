import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useCanvasGestures } from '../useCanvasGestures.js'

function setup() {
  const canvas = document.createElement('div')
  document.body.append(canvas)
  const cancelAnimationRef = { current: vi.fn() }
  renderHook(() =>
    useCanvasGestures({
      canvasRef: { current: canvas },
      cancelAnimationRef,
      onChange: vi.fn(),
      initialX: 0,
      initialY: 0,
      initialScale: 1,
      minZoom: 0.1,
      maxZoom: 10,
    }),
  )
  return { canvas, cancelAnimationRef }
}

describe('useCanvasGestures animation cancellation', () => {
  afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
  })

  it('cancels on wheel pan', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 }),
    )

    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)
  })

  it('cancels on ctrl-wheel zoom', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: 40,
        ctrlKey: true,
      }),
    )

    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)
  })

  it('cancels on gesturestart and gesturechange', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('gesturestart', { cancelable: true }), {
        scale: 1,
        clientX: 10,
        clientY: 10,
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)

    canvas.dispatchEvent(
      Object.assign(new Event('gesturechange', { cancelable: true }), {
        scale: 1.2,
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(2)
  })

  it('cancels on two-finger touchstart and touchmove', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('touchstart', { cancelable: true }), {
        touches: [
          { clientX: 0, clientY: 0 },
          { clientX: 100, clientY: 100 },
        ],
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)

    canvas.dispatchEvent(
      Object.assign(new Event('touchmove', { cancelable: true }), {
        touches: [
          { clientX: 10, clientY: 10 },
          { clientX: 90, clientY: 90 },
        ],
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(2)
  })

  it('does not cancel on a one-finger touchstart', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('touchstart', { cancelable: true }), {
        touches: [{ clientX: 10, clientY: 10 }],
      }),
    )

    expect(cancelAnimationRef.current).not.toHaveBeenCalled()
  })
})
