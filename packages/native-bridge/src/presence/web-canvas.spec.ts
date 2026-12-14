import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import { carriedPoint, WEB_FRAME_GAP, webFrames } from './web-canvas.js'

const WORLD_FRAMES = [
  { frameId: 'page-1', rect: { x: 0, y: 0, width: 1024, height: 2000 } },
  { frameId: 'page-2', rect: { x: 1200, y: 300, width: 375, height: 900 } },
]

const WEB_FRAMES = webFrames(WORLD_FRAMES)

it("places the frames as the web editor's canvas does", () => {
  expect(
    WEB_FRAMES.map(({ frameId, rect }) => [frameId, rect.x, rect.y]),
  ).toEqual([
    ['page-1', 0, 0],
    ['page-2', 1024 + WEB_FRAME_GAP, 0],
  ])
})

it("keeps the gap of the web editor's stylesheet", () => {
  const sheet = readFileSync(
    new URL('../../../core/src/editor/editor.module.css', import.meta.url),
    'utf8',
  )
  expect(sheet).toMatch(
    new RegExp(`\\.canvasContent \\{[^}]*gap: ${WEB_FRAME_GAP}px`, 'u'),
  )
})

it('carries a point to the same place in the frame it is over', () => {
  expect(carriedPoint({ x: 100, y: 50 }, WEB_FRAMES, WORLD_FRAMES)).toEqual({
    x: 100,
    y: 50,
  })
  expect(carriedPoint({ x: 1066, y: 40 }, WEB_FRAMES, WORLD_FRAMES)).toEqual({
    x: 1210,
    y: 340,
  })
  expect(carriedPoint({ x: 1210, y: 340 }, WORLD_FRAMES, WEB_FRAMES)).toEqual({
    x: 1066,
    y: 40,
  })
})

it('keeps a point off every frame with the nearest one', () => {
  expect(carriedPoint({ x: 1030, y: 10 }, WEB_FRAMES, WORLD_FRAMES)).toEqual({
    x: 1030,
    y: 10,
  })
  expect(carriedPoint({ x: 1050, y: 10 }, WEB_FRAMES, WORLD_FRAMES)).toEqual({
    x: 1194,
    y: 310,
  })
  expect(carriedPoint({ x: 1300, y: 5000 }, WEB_FRAMES, WORLD_FRAMES)).toEqual({
    x: 1444,
    y: 5300,
  })
  expect(carriedPoint({ x: 1300, y: 1300 }, WORLD_FRAMES, WEB_FRAMES)).toEqual({
    x: 1156,
    y: 1000,
  })
  expect(carriedPoint({ x: 1100, y: 1500 }, WORLD_FRAMES, WEB_FRAMES)).toEqual({
    x: 1100,
    y: 1500,
  })
})

it('carries nothing without a frame on both sides', () => {
  expect(carriedPoint({ x: 1, y: 1 }, [], WORLD_FRAMES)).toBeNull()
  expect(
    carriedPoint({ x: 1, y: 1 }, WEB_FRAMES.slice(0, 1), WORLD_FRAMES.slice(1)),
  ).toBeNull()
})
