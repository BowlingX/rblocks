import { describe, expect, it } from 'vitest'

import { DEFAULT_IMAGE_TRANSFORM } from '#ui/image-editor/image-transform.js'

import type { ImageEditValue } from './image-edit-value.js'

import {
  EMPTY_IMAGE_EDIT,
  isSameEdit,
  normalizeAlt,
} from './image-edit-value.js'

function edit(overrides: Partial<ImageEditValue> = {}) {
  return { ...EMPTY_IMAGE_EDIT, ...overrides }
}

describe('normalizeAlt', () => {
  // '' would render as `alt=""`, which means "decorative", not "unset".
  it('turns blank input into no override', () => {
    expect(normalizeAlt('')).toBeNull()
    expect(normalizeAlt('   ')).toBeNull()
  })

  it('trims a real value', () => {
    expect(normalizeAlt('  Golden hour  ')).toBe('Golden hour')
  })
})

describe('isSameEdit', () => {
  it('holds for structurally equal values', () => {
    expect(isSameEdit(edit(), edit())).toBe(true)
    expect(
      isSameEdit(edit({ transform: { ...DEFAULT_IMAGE_TRANSFORM } }), edit()),
    ).toBe(true)
  })

  it('separates a cleared alt from a decorative one', () => {
    expect(isSameEdit(edit({ alt: '' }), edit({ alt: null }))).toBe(false)
  })

  it('notices each scalar', () => {
    expect(isSameEdit(edit({ alt: 'a' }), edit())).toBe(false)
    expect(isSameEdit(edit({ priority: true }), edit())).toBe(false)
  })

  it('notices each part of the geometry', () => {
    const cases = [
      { crop: { x: 0, y: 0, width: 0.5, height: 1 } },
      { focalPoint: { x: 0.2, y: 0.3 } },
      { focalMode: 'smart' as const },
      { rotate: 90 as const },
      { flipH: true },
      { flipV: true },
    ]
    for (const change of cases) {
      expect(
        isSameEdit(
          edit({ transform: { ...DEFAULT_IMAGE_TRANSFORM, ...change } }),
          edit(),
        ),
      ).toBe(false)
    }
  })

  it('ignores floating point noise the quantiser removes', () => {
    expect(
      isSameEdit(
        edit({
          transform: {
            ...DEFAULT_IMAGE_TRANSFORM,
            focalPoint: { x: 1 - (1 - 0.5), y: 0.5 },
          },
        }),
        edit(),
      ),
    ).toBe(true)
  })
})
