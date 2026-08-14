import { describe, expect, it } from 'vitest'

import {
  ASSET_EDITOR_PREVIEW_OPTIONS,
  assetProxyUrl,
  imageProxySources,
} from './proxy-url.js'

describe('assetProxyUrl', () => {
  it('appends raw imgproxy options as path segments', () => {
    expect(assetProxyUrl('abc', 'rs:fit:800:0/f:webp/q:80')).toBe(
      '/api/assets/abc/proxy/rs:fit:800:0/f:webp/q:80',
    )
  })

  it('omits the options suffix when none are given', () => {
    expect(assetProxyUrl('abc')).toBe('/api/assets/abc/proxy')
  })

  it('honors a custom base path', () => {
    expect(
      assetProxyUrl('abc', 'w:100', 'https://cdn.example/api/assets'),
    ).toBe('https://cdn.example/api/assets/abc/proxy/w:100')
  })
})

describe('ASSET_EDITOR_PREVIEW_OPTIONS', () => {
  // The dialog needs the untouched source, bounded on both axes: `fit` keeps
  // the aspect (so `assetThumbOptions`' `fill` cannot be reused), and an
  // unbounded second axis lets a panorama decode enormous.
  it('fits the source into the editor frame without cropping it', () => {
    expect(ASSET_EDITOR_PREVIEW_OPTIONS).toBe('rs:fit:1024:1024/f:webp')
  })

  it('carries no width or dpr, so the editor gets one stable image', () => {
    expect(ASSET_EDITOR_PREVIEW_OPTIONS).not.toMatch(/(^|\/)(w|dpr):/u)
  })
})

describe('imageProxySources', () => {
  it('sorts widths and picks the largest as src', () => {
    const { src, sources } = imageProxySources('a', {
      image: { widths: [1000, 400, 800] },
    })
    expect(sources.map((s) => s.width)).toEqual([400, 800, 1000])
    expect(src).toBe(sources[2]?.url)
  })

  it('clamps default widths to the editor frame maximum', () => {
    const { src, sources } = imageProxySources('a')
    expect(sources.map((s) => s.width)).toEqual([640, 1024])
    expect(src).toBe(sources[1]?.url)
  })

  it('replaces oversized widths with the editor maximum', () => {
    const { sources } = imageProxySources('a', { image: { widths: [2400] } })
    expect(sources.map((s) => s.width)).toEqual([1024])
  })

  it('keeps author width sets that fit within the editor maximum', () => {
    const { sources } = imageProxySources('a', {
      image: { widths: [400, 800] },
    })
    expect(sources.map((s) => s.width)).toEqual([400, 800])
  })

  it('appends the per-rendition width after the shared transform', () => {
    const { sources } = imageProxySources('a', {
      image: { widths: [400], transform: 'rs:fill:0:300/q:70' },
    })
    expect(sources[0]?.url).toBe('/api/assets/a/proxy/rs:fill:0:300/q:70/w:400')
  })

  it('inserts the per-value edit between the transform and the width', () => {
    const { sources } = imageProxySources('a', {
      image: { widths: [400], transform: 'q:70' },
      edit: 'c:0.5:0:fp:0.25:0.5/rot:90',
    })
    expect(sources[0]?.url).toBe(
      '/api/assets/a/proxy/q:70/c:0.5:0:fp:0.25:0.5/rot:90/w:400',
    )
  })

  // An empty segment is not a modifier, so a stray `//` would make the whole
  // option string fail to parse, and an unedited value must keep its old URL.
  it('produces the pre-edit URL byte for byte when there is no edit', () => {
    const withoutEdit = imageProxySources('a', {
      image: { widths: [400], transform: 'q:70' },
    })
    for (const edit of ['', undefined]) {
      expect(
        imageProxySources('a', {
          image: { widths: [400], transform: 'q:70' },
          edit,
        }),
      ).toEqual(withoutEdit)
    }
    expect(withoutEdit.src).toBe('/api/assets/a/proxy/q:70/w:400')
  })

  it('drops non-positive and non-finite widths', () => {
    const { sources } = imageProxySources('a', {
      image: { widths: [800, 0, -100, 400, Number.NaN] },
    })
    expect(sources.map((s) => s.width)).toEqual([400, 800])
  })
})
