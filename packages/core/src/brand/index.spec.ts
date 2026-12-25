import { describe, expect, test } from 'vitest'

import { brandLockupSvg, brandMarkSvg } from './index.js'

describe('brandMarkSvg', () => {
  test('builds a parseable document that paints the mark in the given fill', () => {
    const svg = new DOMParser().parseFromString(
      brandMarkSvg({ fill: '#ABCDEF' }),
      'image/svg+xml',
    )
    const mark = svg.querySelector('g')

    expect(svg.querySelector('parsererror')).toBeNull()
    expect(mark?.getAttribute('fill')).toBe('#ABCDEF')
    expect(mark?.querySelectorAll('rect')).toHaveLength(2)
  })
})

describe('brandLockupSvg', () => {
  test('paints the mark and both words in their own fill', () => {
    const svg = new DOMParser().parseFromString(
      brandLockupSvg({ markFill: '#ABCDEF', wordFill: '#123456' }),
      'image/svg+xml',
    )

    expect(svg.querySelector('parsererror')).toBeNull()
    expect(svg.querySelectorAll('g[fill="#ABCDEF"] rect')).toHaveLength(2)
    expect(svg.querySelectorAll('g[fill="#123456"] path')).toHaveLength(2)
  })
})
