import { expect, it } from 'vitest'

import { BridgeError } from '#transport'

import { createCanvasStore, moveFrame } from './canvas-store.js'
import { WORLD } from './world.js'

const frames = [
  {
    id: 'page-1',
    role: 'primary',
    viewport: 'desktop',
    width: 1024,
    height: 768,
  },
] as const

it('moves known frames and refuses unknown ones', () => {
  const store = createCanvasStore(frames)
  moveFrame(store, { frameId: 'page-1', origin: { x: 50, y: 60 } })
  expect(store.getState().origins).toEqual({ 'page-1': { x: 50, y: 60 } })
  expect(() =>
    moveFrame(store, { frameId: 'page-9', origin: { x: 0, y: 0 } }),
  ).toThrow(BridgeError)
})

it('keeps frame origins inside the world', () => {
  const store = createCanvasStore(frames)
  moveFrame(store, {
    frameId: 'page-1',
    origin: { x: WORLD.x - 10, y: 1e9 },
  })
  expect(store.getState().origins['page-1']).toEqual({
    x: WORLD.x,
    y: WORLD.y + WORLD.height,
  })
})

it('lifts frames, each until a move without a generation', () => {
  const store = createCanvasStore([
    ...frames,
    { ...frames[0], id: 'page-2', role: 'secondary' },
  ])
  const move = { frameId: 'page-1', origin: { x: 50, y: 60 } }
  expect(store.getState().lifted).toEqual({})
  moveFrame(store, { ...move, generation: 3 })
  moveFrame(store, { ...move, frameId: 'page-2', generation: 4 })
  moveFrame(store, { ...move, generation: 5 })
  expect(store.getState().lifted).toEqual({ 'page-1': 5, 'page-2': 4 })
  moveFrame(store, move)
  expect(store.getState().lifted).toEqual({ 'page-2': 4 })
  expect(store.getState().origins['page-1']).toEqual(move.origin)
})
