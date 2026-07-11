import { describe, expect, it } from 'vitest'

import { thumbhashToDataUrl } from './thumbhash-placeholder.js'

const SAMPLE_HASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

describe('thumbhashToDataUrl', () => {
  it('returns undefined for missing hashes', () => {
    expect(thumbhashToDataUrl(null)).toBeUndefined()
    expect(thumbhashToDataUrl()).toBeUndefined()
    expect(thumbhashToDataUrl('')).toBeUndefined()
  })

  it('decodes a base64 thumbhash into a png data url', () => {
    const url = thumbhashToDataUrl(SAMPLE_HASH)
    expect(url).toMatch(/^data:image\/png;base64,/u)
  })

  it('memoizes decoded hashes', () => {
    expect(thumbhashToDataUrl(SAMPLE_HASH)).toBe(
      thumbhashToDataUrl(SAMPLE_HASH),
    )
  })

  it('returns undefined for undecodable input', () => {
    expect(thumbhashToDataUrl('a')).toBeUndefined()
  })
})
