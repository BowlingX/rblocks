import { expect, it } from 'vitest'

import { viewportForWidth } from './viewport-sizes.js'

it.each([
  [240, 'mobile'],
  [375, 'mobile'],
  [767, 'mobile'],
  [768, 'tablet'],
  [1023, 'tablet'],
  [1024, 'desktop'],
  [3840, 'desktop'],
] as const)('counts %i as %s', (width, viewport) => {
  expect(viewportForWidth(width)).toBe(viewport)
})
