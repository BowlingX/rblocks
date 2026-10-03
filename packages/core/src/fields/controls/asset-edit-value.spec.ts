import { describe, expect, it } from 'vitest'

import { DEFAULT_IMAGE_TRANSFORM } from '#ui/image-editor/image-transform.js'

import type { AssetFieldValue } from '../asset/types.js'

import {
  applyEditToMarker,
  diffImageEdit,
  toImageEditValue,
} from './asset-edit-value.js'

const marker = (extra: Partial<AssetFieldValue> = {}): AssetFieldValue => ({
  $asset: true,
  id: 'a',
  kind: 'image',
  ...extra,
})

describe('toImageEditValue', () => {
  it('reads an untouched marker as the default edit', () => {
    expect(toImageEditValue(marker())).toEqual({
      transform: DEFAULT_IMAGE_TRANSFORM,
      alt: null,
      caption: null,
      priority: false,
      watermark: null,
      watermarkPosition: null,
      metadata: null,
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
})

describe('diffImageEdit', () => {
  const opened = toImageEditValue(
    marker({ caption: 'Old', metadata: { copyright: 'A', rating: 1 } }),
  )

  it('reports only the keys that changed', () => {
    expect(diffImageEdit(opened, { ...opened, caption: false })).toEqual({
      caption: false,
    })
    expect(diffImageEdit(opened, { ...opened, caption: null })).toEqual({
      caption: null,
    })
  })

  it('merges changed and reset metadata keys onto the live override', () => {
    const next = { ...opened, metadata: { copyright: 'B' } }
    const live = { copyright: 'A', rating: 1, position: 'se' }

    expect(diffImageEdit(opened, next, live)).toEqual({
      metadata: { copyright: 'B', position: 'se' },
    })
  })

  it('writes null once the last override is reset', () => {
    const next = { ...opened, metadata: null }
    expect(diffImageEdit(opened, next, opened.metadata)).toEqual({
      metadata: null,
    })
  })
})
