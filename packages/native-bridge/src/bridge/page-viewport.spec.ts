import { expect, it } from 'vitest'

import { viewportContent } from './page-viewport.js'

it('zooms within the range without user scaling and keeps what else the page sets', () => {
  expect(
    viewportContent(
      'width=1024, initial-scale=2, user-scalable=yes, viewport-fit=cover',
      { min: 0.1, max: 10 },
    ),
  ).toBe(
    'width=device-width, initial-scale=1, minimum-scale=0.1, maximum-scale=10, user-scalable=no, viewport-fit=cover',
  )
})
