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
    offset: 'translate3d(0px, 0px, 0) scale(1)',
    fade: '0',
  })
  expect(backdropGrid({ x: 30, y: -8, scale: 1.5 }).fade).toBe('0.5')
  expect(backdropGrid({ x: 0, y: 0, scale: 0.1 }).offset).toMatch(
    new RegExp(`scale\\(${(24 * 8 * 0.1) / 12}\\)$`, 'u'),
  )
})

it('pans the grid layer within one coarse spacing and scales it within the level', () => {
  expect(backdropGrid({ x: 30, y: -8, scale: 1.5 }).offset).toBe(
    'translate3d(6px, 4px, 0) scale(1.5)',
  )
  expect(backdropGrid({ x: -50, y: 72, scale: 0.5 }).offset).toBe(
    'translate3d(22px, 0px, 0) scale(1)',
  )
})
