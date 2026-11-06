import { expect, it } from 'vitest'

import { viewportContent } from './canvas-viewport.js'

it('zooms from 10% to 1000% without user scaling and keeps what else the page sets', () => {
  expect(
    viewportContent(
      'width=1024, initial-scale=2, user-scalable=yes, viewport-fit=cover',
    ),
  ).toBe(
    'width=device-width, initial-scale=1, minimum-scale=0.1, maximum-scale=10, user-scalable=no, viewport-fit=cover',
  )
})
