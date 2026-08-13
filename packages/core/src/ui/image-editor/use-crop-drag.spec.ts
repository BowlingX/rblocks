import { createRef } from 'react'

import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { ImageTransform } from './image-transform.js'

import { DEFAULT_IMAGE_TRANSFORM } from './image-transform.js'
import { useCropDrag } from './use-crop-drag.js'

const MOVED: ImageTransform = {
  ...DEFAULT_IMAGE_TRANSFORM,
  crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
}

describe('useCropDrag', () => {
  it('keeps the handler factory stable while the value changes', () => {
    const frameRef = createRef<HTMLElement>()
    const { result, rerender } = renderHook(
      ({ value }: { value: ImageTransform }) =>
        useCropDrag({
          value,
          onValueChange: vi.fn(),
          frameRef,
          ratio: null,
          min: { x: 0.01, y: 0.01 },
          snapPx: 6,
        }),
      { initialProps: { value: DEFAULT_IMAGE_TRANSFORM } },
    )

    const before = result.current.handlers
    const beforeMove = result.current.handlers('move')

    rerender({ value: MOVED })

    expect(result.current.handlers).toBe(before)
    const afterMove = result.current.handlers('move')
    expect(afterMove.onPointerDown).toBe(beforeMove.onPointerDown)
    expect(afterMove.onPointerMove).toBe(beforeMove.onPointerMove)
    expect(afterMove.onPointerUp).toBe(beforeMove.onPointerUp)
  })
})
