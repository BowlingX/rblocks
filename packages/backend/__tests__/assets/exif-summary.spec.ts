import { describe, expect, it } from 'vitest'

import { toExifSummary } from '#lib/assets/metadata/exif-summary.js'

const exif = {
  Make: 'FUJIFILM',
  Model: 'X-T5',
  LensModel: 'XF23mmF1.4 R',
  FNumber: 1.4,
  ExposureTime: '1/250',
  ISO: 320,
  FocalLength: '23.0 mm',
  DateTimeOriginal: '2026-05-04T10:30:00',
}

describe('toExifSummary', () => {
  it('formats every supported field from a full blob', () => {
    expect(toExifSummary(exif)).toEqual({
      camera: 'FUJIFILM X-T5',
      lens: 'XF23mmF1.4 R',
      aperture: 'f/1.4',
      exposure: '1/250',
      iso: '320',
      focalLength: '23.0 mm',
      capturedAt: '2026-05-04T10:30:00',
    })
  })

  it('does not repeat the make when the model already contains it', () => {
    expect(toExifSummary({ Make: 'Canon', Model: 'Canon EOS R5' })).toEqual({
      camera: 'Canon EOS R5',
    })
  })

  it('formats numeric exposure and focal length values', () => {
    expect(toExifSummary({ ExposureTime: 0.004, FocalLength: 23 })).toEqual({
      exposure: '1/250 s',
      focalLength: '23 mm',
    })
    expect(toExifSummary({ ExposureTime: 2 })).toEqual({ exposure: '2 s' })
  })

  it('returns null for non-object blobs', () => {
    expect(toExifSummary(null)).toBeNull()
    expect(toExifSummary('exif')).toBeNull()
    expect(toExifSummary([exif])).toBeNull()
  })

  it('returns null when no supported field is present', () => {
    expect(
      toExifSummary({
        Make: '   ',
        Model: null,
        LensModel: { name: 'weird' },
        FNumber: Number.NaN,
        ExposureTime: 0,
        ISO: [320],
        FocalLength: true,
        DateTimeOriginal: 20260504,
      }),
    ).toBeNull()
  })
})
