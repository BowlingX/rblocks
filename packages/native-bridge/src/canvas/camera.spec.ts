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
    spacing: { '--grid-fine': '12px', '--grid-fine-opacity': '0' },
    offset: 'translate3d(0px, 0px, 0)',
  })
  expect(backdropGrid({ x: 30, y: -8, scale: 1.5 }).spacing).toEqual({
    '--grid-fine': '18px',
    '--grid-fine-opacity': '0.5',
  })
  expect(backdropGrid({ x: 0, y: 0, scale: 0.1 }).spacing['--grid-fine']).toBe(
    `${24 * 8 * 0.1}px`,
  )
})

it('pans the grid layer within one coarse spacing', () => {
  expect(backdropGrid({ x: 30, y: -8, scale: 1.5 }).offset).toBe(
    'translate3d(30px, 28px, 0)',
  )
  expect(backdropGrid({ x: -50, y: 72, scale: 0.5 }).offset).toBe(
    'translate3d(22px, 0px, 0)',
  )
})
