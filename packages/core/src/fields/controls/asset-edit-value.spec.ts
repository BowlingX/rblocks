import { describe, expect, it } from 'vitest'

import { DEFAULT_IMAGE_TRANSFORM } from '#ui/image-editor/image-transform.js'

import type { AssetFieldValue } from '../asset/types.js'

import {
  applyEditToMarker,
  intrinsicSizeOf,
  toImageEditValue,
} from './asset-edit-value.js'

const marker = (extra: Partial<AssetFieldValue> = {}): AssetFieldValue => ({
  $asset: true,
  id: 'a',
  kind: 'image',
  width: 800,
  height: 600,
  ...extra,
})

describe('toImageEditValue', () => {
  it('reads an untouched marker as the default edit', () => {
    expect(toImageEditValue(marker())).toEqual({
      transform: DEFAULT_IMAGE_TRANSFORM,
      alt: null,
      priority: false,
    })
  })

  it('inflates the stored keys', () => {
    const value = toImageEditValue(
      marker({ image: { rotate: 90 }, alt: 'A hero', priority: true }),
    )
    expect(value.transform.rotate).toBe(90)
    expect(value.alt).toBe('A hero')
    expect(value.priority).toBe(true)
  })
})

describe('intrinsicSizeOf', () => {
  it('reports the snapshot when it is usable', () => {
    expect(intrinsicSizeOf(marker())).toEqual({ width: 800, height: 600 })
  })

  it('reports nothing for a snapshot that predates dimensions', () => {
    expect(intrinsicSizeOf(marker({ width: null, height: null }))).toBeNull()
    expect(intrinsicSizeOf(marker({ width: 0, height: 0 }))).toBeNull()
  })
})

describe('applyEditToMarker', () => {
  const edit = toImageEditValue(marker())

  it('returns the same object when nothing changed, so no write happens', () => {
    const value = marker()
    expect(applyEditToMarker(value, edit)).toBe(value)
  })

  it('stores only what departs from the default', () => {
    const next = applyEditToMarker(marker(), {
      ...edit,
      transform: { ...DEFAULT_IMAGE_TRANSFORM, rotate: 180 },
      alt: 'A hero',
      priority: true,
    })
    expect(next).toEqual({
      ...marker(),
      image: { rotate: 180 },
      alt: 'A hero',
      priority: true,
    })
  })

  // Omitting a key clears nothing wherever the write merges, so a cleared
  // override has to be written as an explicit null.
  it('clears a previously set key explicitly, not by omission', () => {
    const edited = marker({
      image: { rotate: 90 },
      alt: 'Old',
      priority: true,
    })
    const next = applyEditToMarker(edited, edit)

    expect(next).toHaveProperty('alt', null)
    expect(next).toHaveProperty('image', null)
    expect(next).toHaveProperty('priority', false)
  })

  it('leaves a key that was never set absent', () => {
    const next = applyEditToMarker(marker(), { ...edit, priority: true })

    expect(next).not.toHaveProperty('alt')
    expect(next).not.toHaveProperty('image')
  })

  it('treats an explicit null as unchanged, so reopening does not dirty it', () => {
    const cleared = marker({ alt: null, image: null, priority: false })
    expect(applyEditToMarker(cleared, edit)).toBe(cleared)
  })

  it('clears every key an edit returns to its default', () => {
    const edited = marker({
      image: { rotate: 90 },
      alt: 'Old',
      priority: true,
    })
    const next = applyEditToMarker(edited, edit)
    expect(next.image).toBeNull()
    expect(next.alt).toBeNull()
    expect(next.priority).toBe(false)
    expect(next.id).toBe('a')
  })

  it('leaves the snapshot keys alone', () => {
    const next = applyEditToMarker(marker(), { ...edit, priority: true })
    expect(next.width).toBe(800)
    expect(next.height).toBe(600)
    expect(next.kind).toBe('image')
  })
})
