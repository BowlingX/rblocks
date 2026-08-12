import { describe, expect, test } from 'vitest'

import { brandMarkSvg } from './index.js'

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
