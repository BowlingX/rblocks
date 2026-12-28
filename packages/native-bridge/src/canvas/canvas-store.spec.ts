import { expect, it } from 'vitest'

import { BridgeError } from '#transport'

import { arrangeFrames, createCanvasStore, moveFrame } from './canvas-store.js'
import { WORLD } from './world.js'

const frames = [{ id: 'page-1', width: 1024 }]
const both = [...frames, { id: 'page-2', width: 375 }]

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
  const store = createCanvasStore(both)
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

it('places the frames that replace others, and puts down one that went', () => {
  const store = createCanvasStore(both)
  const lift = { origin: { x: 0, y: 0 }, generation: 1 }
  moveFrame(store, { ...lift, frameId: 'page-1' })
  moveFrame(store, { ...lift, frameId: 'page-2' })
  arrangeFrames(store, frames)
  expect(store.getState()).toEqual({
    frames,
    origins: { 'page-1': { x: 0, y: 0 } },
    lifted: { 'page-1': 1 },
  })
  const placed = store.getState()
  arrangeFrames(store, frames)
  expect(store.getState()).toBe(placed)
})
