import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { ImageTransform } from './image-transform.js'

import { ASPECT_PRESET_IDS } from './aspect-presets.js'
import { DEFAULT_IMAGE_TRANSFORM } from './image-transform.js'
import { useTransformActions } from './use-transform-actions.js'

const FRAME = { width: 4000, height: 3000 }

function setup(onValueChange = vi.fn(), presets = ASPECT_PRESET_IDS) {
  const setPreset = vi.fn()
  const { result, rerender } = renderHook(
    ({ value }: { value: ImageTransform }) =>
      useTransformActions({
        value,
        frame: FRAME,
        presets,
        onValueChange,
        setPreset,
      }),
    { initialProps: { value: DEFAULT_IMAGE_TRANSFORM } },
  )
  return { result, rerender, onValueChange, setPreset }
}

const MOVED: ImageTransform = {
  ...DEFAULT_IMAGE_TRANSFORM,
  crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
}

describe('useTransformActions', () => {
  it('keeps every action identity across a value change', () => {
    const { result, rerender } = setup()
    const before = { ...result.current }

    rerender({ value: MOVED })

    expect(result.current.emit).toBe(before.emit)
    expect(result.current.selectPreset).toBe(before.selectPreset)
    expect(result.current.rotate).toBe(before.rotate)
    expect(result.current.flip).toBe(before.flip)
    expect(result.current.reset).toBe(before.reset)
    expect(result.current.setFocalMode).toBe(before.setFocalMode)
  })

  it('applies the focal mode to the latest value', () => {
    const onValueChange = vi.fn()
    const { result, rerender } = setup(onValueChange)

    rerender({ value: MOVED })
    result.current.setFocalMode('smart')

    const next = onValueChange.mock.calls.at(-1)?.[0] as ImageTransform
    expect(next.focalMode).toBe('smart')
    expect(next.crop).toEqual(MOVED.crop)
  })

  it('still acts on the latest value, not the one it closed over', () => {
    const onValueChange = vi.fn()
    const { result, rerender } = setup(onValueChange)

    rerender({ value: MOVED })
    result.current.rotate(1)

    const next = onValueChange.mock.calls.at(-1)?.[0] as ImageTransform
    expect(next.rotate).toBe(90)
    expect(next.crop).toEqual(MOVED.crop)
  })

  it('resets to the first offered preset when free is not offered', () => {
    const { result, setPreset } = setup(vi.fn(), ['16:9', '1:1'])

    result.current.reset()

    expect(setPreset).toHaveBeenCalledWith('16:9')
  })
})
