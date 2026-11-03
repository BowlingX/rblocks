import { expect, it } from 'vitest'

import { backdropGrid, cameraOf, transformOf } from './camera.js'

it('turns the world point at the top left into the CSS transform and back', () => {
  const camera = { x: 100, y: -50, scale: 2 }
  expect(transformOf(camera)).toEqual({ x: -200, y: 100, scale: 2 })
  expect(cameraOf(transformOf(camera))).toEqual(camera)
  expect(transformOf({ x: 0, y: 0, scale: 1 })).toEqual({
    x: 0,
    y: 0,
    scale: 1,
  })
  expect(Object.is(cameraOf({ x: 0, y: 0, scale: 3 }).x, 0)).toBe(true)
})

it('keeps the finer grid between the minimum spacing and twice of it, fading it in as it grows', () => {
  expect(backdropGrid({ x: 0, y: 0, scale: 1 })).toEqual({
    '--grid-fine': '12px',
    '--grid-fine-opacity': '0',
    '--grid-x': '0px',
    '--grid-y': '0px',
  })
  expect(backdropGrid({ x: 30, y: -8, scale: 1.5 })).toMatchObject({
    '--grid-fine': '18px',
    '--grid-fine-opacity': '0.5',
    '--grid-x': '30px',
    '--grid-y': '-8px',
  })
  expect(backdropGrid({ x: 0, y: 0, scale: 0.1 })['--grid-fine']).toBe(
    `${24 * 8 * 0.1}px`,
  )
})
