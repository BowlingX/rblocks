import { describe, expect, test } from 'vitest'

import { BRAND_LIME_400, brandMarkDataUri, brandMarkSvg } from './index.js'

describe('brandMarkSvg', () => {
  test('renders the mark as a standalone document', () => {
    expect(brandMarkSvg({ fill: BRAND_LIME_400 })).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="15 8 70 84" width="70" height="84" fill="none">' +
        '<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">' +
        '<rect width="100" height="100" fill="#fff"/>' +
        '<path d="M-3.7 80.3 L80.3 -3.7" stroke="#000" stroke-width="15.2" stroke-linecap="round"/>' +
        '</mask>' +
        '<g fill="#C6F600" mask="url(#cut)">' +
        '<rect x="15" y="8" width="32.7" height="84" rx="11.7"/>' +
        '<rect x="15" y="8" width="70" height="32.7" rx="11.7"/>' +
        '</g></svg>',
    )
  })

  test('recolours only the mark, never the cut', () => {
    const svg = brandMarkSvg({ fill: '#ABCDEF' })

    expect(svg).toContain('<g fill="#ABCDEF"')
    expect(svg).toContain('stroke="#000"')
  })
})

describe('brandMarkDataUri', () => {
  test('base64-encodes the same document', () => {
    const options = { fill: BRAND_LIME_400 }
    const prefix = 'data:image/svg+xml;base64,'
    const uri = brandMarkDataUri(options)

    expect(uri.startsWith(prefix)).toBe(true)
    expect(atob(uri.slice(prefix.length))).toBe(brandMarkSvg(options))
  })
})
