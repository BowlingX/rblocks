import { describe, expect, it } from 'vitest'

import { assetVariantKey, imageEditOptions } from './image-edit.js'
import { parseImgproxyOptions } from './imgproxy.js'

describe('imageEditOptions', () => {
  it('compiles nothing when there is nothing to compile', () => {
    expect(imageEditOptions()).toBe('')
    expect(imageEditOptions(null)).toBe('')
    expect(imageEditOptions({})).toBe('')
  })

  it('positions a crop by its own centre, in source fractions', () => {
    expect(
      imageEditOptions({ crop: { x: 0, y: 0, width: 0.5, height: 1 } }),
    ).toBe('c:0.5:0:fp:0.25:0.5')
  })

  it('collapses a full-extent axis to zero', () => {
    expect(
      imageEditOptions({ crop: { x: 0, y: 0.25, width: 1, height: 0.5 } }),
    ).toBe('c:0:0.5:fp:0.5:0.5')
  })

  it('emits the focus point in output fractions', () => {
    expect(imageEditOptions({ focus: { x: 0.25, y: 0.75 } })).toBe(
      'g:fp:0.25:0.75',
    )
  })

  it('maps the focus point through the crop it sits in', () => {
    expect(
      imageEditOptions({
        crop: { x: 0.5, y: 0, width: 0.5, height: 1 },
        focus: { x: 0.75, y: 0.25 },
      }),
    ).toBe('c:0.5:0:fp:0.75:0.5/g:fp:0.5:0.25')
  })

  it('prefers smart gravity over a placed point, which it keeps stored', () => {
    expect(
      imageEditOptions({ smartFocus: true, focus: { x: 0.25, y: 0.75 } }),
    ).toBe('g:sm')
  })

  it('emits orientation the way imgproxy applies it: rotate, then flip', () => {
    expect(imageEditOptions({ rotate: 90 })).toBe('rot:90')
    expect(imageEditOptions({ flipH: true })).toBe('fl:1:0')
    expect(imageEditOptions({ flipV: true })).toBe('fl:0:1')
    // A single mirror conjugates the rotation.
    expect(imageEditOptions({ rotate: 90, flipH: true })).toBe('rot:270/fl:1:0')
    expect(imageEditOptions({ rotate: 270, flipH: true })).toBe('rot:90/fl:1:0')
    expect(imageEditOptions({ rotate: 90, flipH: true, flipV: true })).toBe(
      'rot:90/fl:1:1',
    )
  })

  it('orders the chain crop, gravity, rotate, flip', () => {
    expect(
      imageEditOptions({
        crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
        focus: { x: 0.15, y: 0.55 },
        rotate: 180,
        flipV: true,
      }),
    ).toBe('c:0.3:0.4:fp:0.25:0.4/g:fp:0.8333:0.875/rot:180/fl:0:1')
  })

  it('only ever emits chains the signing allowlist accepts', () => {
    const chains = [
      { crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 } },
      { crop: { x: 0, y: 0, width: 1, height: 1 }, focus: { x: 1, y: 1 } },
      { smartFocus: true },
      { rotate: 270 as const, flipH: true, flipV: true },
    ]
    for (const options of chains) {
      expect(parseImgproxyOptions(imageEditOptions(options))).not.toBeNull()
    }
  })
})

describe('assetVariantKey', () => {
  it('is the bare id when nothing was edited', () => {
    expect(assetVariantKey('a')).toBe('a')
    expect(assetVariantKey('a', '')).toBe('a')
    expect(assetVariantKey('a', null)).toBe('a')
  })

  it('separates two edits of one asset', () => {
    expect(assetVariantKey('a', 'rot:90')).not.toBe(
      assetVariantKey('a', 'rot:180'),
    )
    expect(assetVariantKey('a', 'rot:90')).not.toBe(assetVariantKey('a'))
  })
})
