import { describe, expect, it } from 'vitest'

import {
  fromImageEditFormValues,
  toImageEditFormValues,
} from './image-edit-form-schema.js'
import { EMPTY_IMAGE_EDIT } from './image-edit-value.js'

const WATERMARK = { position: 'se', positions: ['se', 'sw'] } as const

describe('fromImageEditFormValues', () => {
  it('keeps a hidden caption until it is cleared', () => {
    const fields = { caption: { inherited: null }, visibleKeys: [] }
    const off = { ...EMPTY_IMAGE_EDIT, caption: false as const }
    expect(
      fromImageEditFormValues(toImageEditFormValues(off, fields), off, fields)
        .caption,
    ).toBe(false)
    expect(fromImageEditFormValues({}, off, fields).caption).toBeNull()
    expect(
      fromImageEditFormValues({ caption: 'Dusk' }, off, fields).caption,
    ).toBe('Dusk')
    expect(
      fromImageEditFormValues(
        {},
        { ...EMPTY_IMAGE_EDIT, caption: 'Dusk' },
        fields,
      ).caption,
    ).toBeNull()
  })

  it('keeps the stored value of a field the form does not show', () => {
    const stored = {
      ...EMPTY_IMAGE_EDIT,
      caption: 'Dusk',
      watermark: false,
      watermarkPosition: 'sw',
    } as const
    expect(
      fromImageEditFormValues({ watermark: { show: true } }, stored, {
        visibleKeys: [],
      }),
    ).toMatchObject({
      caption: 'Dusk',
      watermark: false,
      watermarkPosition: 'sw',
    })
  })
})

describe('the watermark group', () => {
  const fieldsOf = (show: boolean) => ({
    watermark: { ...WATERMARK, show },
    visibleKeys: [],
  })
  const stored = (watermark: boolean | null, position: 'sw' | null = null) => ({
    ...EMPTY_IMAGE_EDIT,
    watermark,
    watermarkPosition: position,
  })

  it.each([
    [stored(null), true, { show: true, position: undefined }],
    [stored(null), false, { show: false }],
    [stored(false), true, { show: false }],
    [stored(true, 'sw'), false, { show: true, position: 'sw' }],
  ])('shows %j of an asset with watermark=%s as %j', (value, show, form) => {
    expect(toImageEditFormValues(value, fieldsOf(show)).watermark).toEqual(form)
  })

  it.each([
    [{ show: true }, true, { watermark: null, watermarkPosition: null }],
    [{ show: false }, false, { watermark: null, watermarkPosition: null }],
    [{ show: false }, true, { watermark: false, watermarkPosition: null }],
    [{ show: true }, false, { watermark: true, watermarkPosition: null }],
    [
      { show: true, position: 'sw' },
      true,
      { watermark: null, watermarkPosition: 'sw' },
    ],
  ] as const)(
    'stores %j over an asset with watermark=%s as %j',
    (form, show, expected) => {
      expect(
        fromImageEditFormValues(
          { watermark: form },
          stored(true, 'sw'),
          fieldsOf(show),
        ),
      ).toMatchObject(expected)
    },
  )

  it('round-trips an untouched placement, so Apply stays a no-op', () => {
    for (const value of [stored(null), stored(false), stored(null, 'sw')]) {
      const fields = fieldsOf(true)
      const form = toImageEditFormValues(value, fields)
      expect(fromImageEditFormValues(form, value, fields)).toMatchObject({
        watermark: value.watermark,
        watermarkPosition: value.watermarkPosition,
      })
    }
  })
})
