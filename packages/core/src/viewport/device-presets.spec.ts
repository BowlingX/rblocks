import { describe, expect, it } from 'vitest'

import {
  DEVICE_PRESETS,
  DEVICE_WIDTHS,
  deviceNameForWidth,
  viewportForWidth,
} from './device-presets.js'
import { VIEWPORT_WIDTHS } from './viewport-sizes.js'

it.each([
  [240, 'mobile', undefined],
  [375, 'mobile', undefined],
  [402, 'mobile', 'iPhone Pro'],
  [743, 'mobile', undefined],
  [744, 'tablet', 'iPad mini'],
  [768, 'tablet', undefined],
  [1023, 'tablet', undefined],
  [1024, 'desktop', undefined],
  [1376, 'tablet', 'iPad Pro 13″'],
  [1377, 'desktop', undefined],
  [3840, 'desktop', undefined],
] as const)('counts %i as %s, named %s', (width, viewport, name) => {
  expect(viewportForWidth(width)).toBe(viewport)
  expect(deviceNameForWidth(width)).toBe(name)
})

describe('DEVICE_PRESETS', () => {
  const widths = DEVICE_PRESETS.map(({ devices }) =>
    devices.map(({ width }) => width),
  )

  it('has one device per width, narrowest first in its group', () => {
    expect(DEVICE_WIDTHS).toEqual(widths.flat())
    for (const group of widths) {
      expect(group).toEqual(group.toSorted((a, b) => a - b))
    }
  })
  it('has the width of every new frame', () => {
    expect(DEVICE_WIDTHS).toEqual(
      expect.arrayContaining(Object.values(VIEWPORT_WIDTHS)),
    )
  })
})
