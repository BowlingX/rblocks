import { describe, expect, it } from 'vitest'

import { assetMimeTypesMatching, resolveAssetMime } from './index.js'

describe('assetMimeTypesMatching', () => {
  it('resolves exact and wildcard patterns over the registry', () => {
    expect(assetMimeTypesMatching(['video/*', 'application/pdf'])).toEqual([
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'application/pdf',
    ])
    expect(assetMimeTypesMatching(['text/*'])).toEqual([])
  })
})

describe('resolveAssetMime', () => {
  it('resolves types the browser does not know by extension', () => {
    expect(resolveAssetMime('', 'intro.LOTTIE')).toBe(
      'application/zip+dotlottie',
    )
    expect(resolveAssetMime('application/octet-stream', 'intro.lottie')).toBe(
      'application/zip+dotlottie',
    )
  })

  it('keeps reported and unresolvable types', () => {
    expect(resolveAssetMime('text/html', 'page.png')).toBe('text/html')
    expect(resolveAssetMime('', 'archive.tar')).toBe('')
  })
})
