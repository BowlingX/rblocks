import { describe, expect, it } from 'vitest'

import { rgbOf } from './colors.js'

describe('rgbOf', () => {
  it.each([
    ['rgb(79, 70, 229)', 'rgb(79, 70, 229)'],
    ['rgba(0, 0, 0, 0.5)', 'rgba(0, 0, 0, 0.5)'],
    ['oklch(70% 0.1 200)', 'rgb(64, 177, 183)'],
    ['color(display-p3 1 0 0)', 'rgb(255, 0, 0)'],
    ['nonsense', null],
  ])('reads %s as %s', (color, rgb) => {
    expect(rgbOf(color)).toBe(rgb)
  })
})
