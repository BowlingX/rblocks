import { expect, it } from 'vitest'

import {
  cameraOf,
  cameraStyle,
  markerStyle,
  screenRectOf,
  transformOf,
} from './camera.js'

it('turns the world point at the top left into the transform and back', () => {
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

it('projects world rects into the web view', () => {
  const transform = transformOf({ x: 100, y: -50, scale: 0.5 })
  expect(
    screenRectOf({ x: 120, y: 0, width: 40, height: 20 }, transform),
  ).toEqual({ left: 10, top: 25, width: 20, height: 10 })
})

it('writes the camera and its generation as CSS transforms', () => {
  expect(cameraStyle({ x: 100, y: -50, scale: 2.5 })).toBe(
    'translate(-250px, 125px) scale(2.5)',
  )
  expect(markerStyle(12)).toBe('translateX(12px)')
})
