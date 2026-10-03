import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { ImageTransform } from '#ui/image-editor/image-transform.js'

import {
  DEFAULT_IMAGE_TRANSFORM,
  withDisplayCrop,
} from '#ui/image-editor/image-transform.js'

import type { AssetImageOptions } from './image-options.js'

import { assetImageOptionsSchema } from './image-options-schema.js'
import {
  cropCenter,
  focalPointOf,
  isCentered,
  objectPositionOf,
  toEditorValue,
  toStoredOptions,
} from './image-options.js'

function transform(overrides: Partial<ImageTransform> = {}): ImageTransform {
  return { ...DEFAULT_IMAGE_TRANSFORM, ...overrides }
}

describe('toStoredOptions', () => {
  it('stores nothing for an untouched transform', () => {
    expect(toStoredOptions(DEFAULT_IMAGE_TRANSFORM)).toBeUndefined()
  })

  it('drops a full-frame crop by exact equality, not an epsilon', () => {
    expect(
      toStoredOptions(transform({ crop: { x: 0, y: 0, width: 1, height: 1 } })),
    ).toBeUndefined()
    expect(
      toStoredOptions(
        transform({ crop: { x: 0, y: 0, width: 0.9999, height: 1 } }),
      ),
    ).toEqual({ crop: { x: 0, y: 0, width: 0.9999, height: 1 } })
  })

  it('keeps a focal point that is off the centre of its crop', () => {
    expect(
      toStoredOptions(transform({ focalPoint: { x: 0.2, y: 0.7 } })),
    ).toEqual({ focus: { x: 0.2, y: 0.7 } })
  })

  it('drops a focal point at the centre of a moved crop', () => {
    const crop = { x: 0.5, y: 0, width: 0.5, height: 1 }
    expect(
      toStoredOptions(transform({ crop, focalPoint: cropCenter(crop) })),
    ).toEqual({ crop })
  })

  it('keeps the inherited centre point after a crop, because it is no longer central', () => {
    // `withDisplayCrop` clamps the focal point into the crop, never recentres it.
    const cropped = withDisplayCrop(DEFAULT_IMAGE_TRANSFORM, {
      x: 0,
      y: 0,
      width: 0.5,
      height: 1,
    })
    expect(cropped.focalPoint).toEqual({ x: 0.5, y: 0.5 })
    expect(toStoredOptions(cropped)).toEqual({
      crop: { x: 0, y: 0, width: 0.5, height: 1 },
      focus: { x: 0.5, y: 0.5 },
    })
  })

  it('keeps a placed focal point in smart mode, so switching back does not lose it', () => {
    expect(
      toStoredOptions(
        transform({ focalMode: 'smart', focalPoint: { x: 0.2, y: 0.7 } }),
      ),
    ).toEqual({ smartFocus: true, focus: { x: 0.2, y: 0.7 } })
  })

  it('stores smart mode alone when the point is central', () => {
    expect(toStoredOptions(transform({ focalMode: 'smart' }))).toEqual({
      smartFocus: true,
    })
  })

  it('drops a zero rotation and false flips', () => {
    expect(
      toStoredOptions(transform({ rotate: 0, flipH: false, flipV: false })),
    ).toBeUndefined()
  })

  it('stores each orientation flag it was given', () => {
    expect(
      toStoredOptions(transform({ rotate: 270, flipH: true, flipV: true })),
    ).toEqual({ rotate: 270, flipH: true, flipV: true })
  })
})

describe('toEditorValue', () => {
  it('refills every default for an absent value', () => {
    expect(toEditorValue()).toEqual(DEFAULT_IMAGE_TRANSFORM)
    expect(toEditorValue(null)).toEqual(DEFAULT_IMAGE_TRANSFORM)
    expect(toEditorValue({})).toEqual(DEFAULT_IMAGE_TRANSFORM)
  })

  it('refills an absent focus with the centre of the crop', () => {
    const crop = { x: 0.5, y: 0, width: 0.5, height: 1 }
    expect(toEditorValue({ crop }).focalPoint).toEqual({ x: 0.75, y: 0.5 })
  })

  it('heals a crop that escaped the unit square', () => {
    expect(
      toEditorValue({ crop: { x: 0.9, y: 0, width: 0.5, height: 1 } }).crop,
    ).toEqual({ x: 0.5, y: 0, width: 0.5, height: 1 })
  })
})

describe('focalPointOf', () => {
  it('is null when nothing places the point off the centre', () => {
    expect(focalPointOf(null)).toBeNull()
    expect(focalPointOf({})).toBeNull()
    expect(
      focalPointOf({ crop: { x: 0, y: 0, width: 0.5, height: 1 } }),
    ).toBeNull()
  })

  it('is null when smart delivery owns the framing', () => {
    expect(
      focalPointOf({ focus: { x: 0.2, y: 0.7 }, smartFocus: true }),
    ).toBeNull()
  })

  it('maps the point into the delivered image', () => {
    expect(focalPointOf({ focus: { x: 0.2, y: 0.7 } })).toEqual({
      x: 0.2,
      y: 0.7,
    })
    expect(
      focalPointOf({
        crop: { x: 0.5, y: 0, width: 0.5, height: 1 },
        focus: { x: 0.75, y: 0.7 },
      }),
    ).toEqual({ x: 0.5, y: 0.7 })
  })
})

describe('objectPositionOf', () => {
  it('formats a focal point as percentages and leaves the centre to the browser', () => {
    expect(objectPositionOf({ x: 0.7, y: 0.35 })).toBe('70.00% 35.00%')
    expect(objectPositionOf(null)).toBeUndefined()
  })
})

describe('toStoredOptions / toEditorValue', () => {
  const STORED: AssetImageOptions[] = [
    {},
    { crop: { x: 0, y: 0, width: 0.5, height: 0.5 } },
    { crop: { x: 0.25, y: 0.3333, width: 0.5, height: 0.25 } },
    { focus: { x: 0.1, y: 0.9 } },
    { smartFocus: true },
    { smartFocus: true, focus: { x: 0.1, y: 0.9 } },
    { rotate: 90 },
    { rotate: 180, flipH: true },
    { rotate: 270, flipV: true },
    { flipH: true, flipV: true },
    {
      crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
      focus: { x: 0.15, y: 0.55 },
      smartFocus: true,
      rotate: 90,
      flipH: true,
      flipV: true,
    },
  ]

  it('round-trips every sparse shape exactly', () => {
    for (const stored of STORED) {
      const expected = Object.keys(stored).length === 0 ? undefined : stored
      expect(toStoredOptions(toEditorValue(stored))).toEqual(expected)
    }
  })

  it('round-trips a grid of crops with an inherited centre focus', () => {
    for (const x of [0, 0.25, 0.5]) {
      for (const width of [0.25, 0.5, 1 - x]) {
        for (const height of [0.3333, 0.5, 1]) {
          const crop = { x, y: 0, width, height }
          const stored = { crop }
          const value = toEditorValue(stored)
          expect(isCentered(value.focalPoint, value.crop)).toBe(true)
          expect(toStoredOptions(value)).toEqual(
            x === 0 && width === 1 && height === 1 ? undefined : stored,
          )
        }
      }
    }
  })
})

describe('assetImageOptionsSchema', () => {
  it('accepts a sparse object and an empty one', () => {
    expect(assetImageOptionsSchema.safeParse({}).success).toBe(true)
    expect(
      assetImageOptionsSchema.safeParse({ rotate: 90, flipH: true }).success,
    ).toBe(true)
  })

  it('rejects an unknown key instead of dropping it', () => {
    const result = assetImageOptionsSchema.safeParse({
      cropp: { x: 0, y: 0, width: 1, height: 1 },
    })
    expect(result.success).toBe(false)
    expect(z.prettifyError(result.error!)).toMatch(/unrecognized key/iu)
  })

  it('rejects a crop that leaves the image', () => {
    expect(
      assetImageOptionsSchema.safeParse({
        crop: { x: 0.6, y: 0, width: 0.5, height: 1 },
      }).success,
    ).toBe(false)
  })

  it('rejects out-of-range fractions and rotations', () => {
    expect(
      assetImageOptionsSchema.safeParse({ focus: { x: 1.5, y: 0 } }).success,
    ).toBe(false)
    expect(assetImageOptionsSchema.safeParse({ rotate: 45 }).success).toBe(
      false,
    )
    expect(assetImageOptionsSchema.safeParse({ rotate: 0 }).success).toBe(false)
  })
})
