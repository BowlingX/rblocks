import { StrictMode, createElement, type PropsWithChildren } from 'react'

import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useVariantYdoc } from './use-variant-ydoc.js'

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  })
}

describe('useVariantYdoc', () => {
  it('destroys the outgoing doc after a variant switch and keeps the current one', async () => {
    const { result, rerender } = renderHook(
      ({ variantId }) => useVariantYdoc(variantId),
      { initialProps: { variantId: 'a' } },
    )
    const first = result.current

    rerender({ variantId: 'b' })
    const second = result.current
    expect(second).not.toBe(first)

    await nextFrame()
    expect(first?.isDestroyed).toBe(true)
    expect(second?.isDestroyed).toBe(false)
  })

  it('keeps the doc alive through a strict-mode effect replay', async () => {
    const wrapper = ({ children }: PropsWithChildren) =>
      createElement(StrictMode, null, children)
    const { result } = renderHook(
      ({ variantId }) => useVariantYdoc(variantId),
      { initialProps: { variantId: 'a' }, wrapper },
    )

    await nextFrame()
    expect(result.current?.isDestroyed).toBe(false)
  })

  it('destroys the doc after unmount', async () => {
    const { result, unmount } = renderHook(
      ({ variantId }) => useVariantYdoc(variantId),
      { initialProps: { variantId: 'a' } },
    )
    const doc = result.current

    unmount()
    await nextFrame()
    expect(doc?.isDestroyed).toBe(true)
  })
})
