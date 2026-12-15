import { expect, it } from 'vitest'

import {
  cameraOf,
  cameraStyle,
  hasPageScale,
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

it('divides the camera by the page scale and names both in the marker', () => {
  const transform = transformOf({ x: 100, y: -50, scale: 2.5 })
  expect(cameraStyle(transform, 1)).toBe('translate(-250px, 125px) scale(2.5)')
  expect(cameraStyle(transform, 2.5)).toBe('translate(-100px, 50px) scale(1)')
  expect(markerStyle(12, 2.5)).toBe('translate(12px, 2.5px)')
})

it('takes a page scale within a twentieth of a percent for the wanted one', () => {
  expect(hasPageScale(1, 1)).toBe(true)
  expect(hasPageScale(2.5004, 2.5)).toBe(true)
  expect(hasPageScale(2.49, 2.5)).toBe(false)
  expect(hasPageScale(1, 2.5)).toBe(false)
})
