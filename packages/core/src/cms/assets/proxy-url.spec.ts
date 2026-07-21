import { describe, expect, it } from 'vitest'

import { assetProxyUrl, imageProxySources } from './proxy-url.js'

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

describe('imageProxySources', () => {
  it('sorts widths and picks the largest as src', () => {
    const { src, sources } = imageProxySources('a', {
      widths: [1000, 400, 800],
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
    const { sources } = imageProxySources('a', { widths: [2400] })
    expect(sources.map((s) => s.width)).toEqual([1024])
  })

  it('keeps author width sets that fit within the editor maximum', () => {
    const { sources } = imageProxySources('a', { widths: [400, 800] })
    expect(sources.map((s) => s.width)).toEqual([400, 800])
  })

  it('appends the per-rendition width after the shared transform', () => {
    const { sources } = imageProxySources('a', {
      widths: [400],
      transform: 'rs:fill:0:300/q:70',
    })
    expect(sources[0]?.url).toBe('/api/assets/a/proxy/rs:fill:0:300/q:70/w:400')
  })

  it('drops non-positive and non-finite widths', () => {
    const { sources } = imageProxySources('a', {
      widths: [800, 0, -100, 400, Number.NaN],
    })
    expect(sources.map((s) => s.width)).toEqual([400, 800])
  })
})
