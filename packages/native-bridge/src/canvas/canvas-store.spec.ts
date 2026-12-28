import { expect, it } from 'vitest'

import { BridgeError } from '#transport'

import {
  arrangeFrames,
  createCanvasStore,
  moveFrame,
  resizeFrame,
} from './canvas-store.js'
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

it('resizes a frame and keeps the distance of those right of it', () => {
  const store = createCanvasStore(both)
  resizeFrame(store, { frameId: 'page-1', width: 1200, generation: 3 })
  expect(store.getState()).toEqual({
    frames: [{ id: 'page-1', width: 1200 }, both[1]],
    origins: { 'page-1': { x: 0, y: 0 }, 'page-2': { x: 1320, y: 0 } },
    lifted: { 'page-1': 3 },
    followers: { 'page-1': ['page-2'] },
  })
  const configured = [{ id: 'page-1', width: 1200 }, both[1]!]
  arrangeFrames(store, configured)
  expect(store.getState().origins['page-2']).toEqual({ x: 1320, y: 0 })
  resizeFrame(store, { frameId: 'page-1', width: 1024 })
  expect(store.getState()).toMatchObject({
    origins: { 'page-2': { x: 1144, y: 0 } },
    lifted: {},
  })
  expect(() => resizeFrame(store, { frameId: 'page-9', width: 500 })).toThrow(
    BridgeError,
  )
})

it('puts the frames back as a resized one gets its width back', () => {
  const store = createCanvasStore(both)
  const below = { x: 600, y: 2000 }
  moveFrame(store, { frameId: 'page-2', origin: below })
  for (const width of [800, 500, 700, 1024]) {
    resizeFrame(store, { frameId: 'page-1', width, generation: 1 })
    expect(store.getState().origins['page-2']).toEqual(below)
  }
  resizeFrame(store, { frameId: 'page-1', width: 500 })
  resizeFrame(store, { frameId: 'page-1', width: 700, generation: 2 })
  expect(store.getState().origins['page-2']).toEqual({ x: 800, y: 2000 })
})

it('keeps who follows a resized frame as another one is put down', () => {
  const store = createCanvasStore([...both, { id: 'page-3', width: 768 }])
  const over = { x: 900, y: 0 }
  moveFrame(store, { frameId: 'page-3', origin: over })
  resizeFrame(store, { frameId: 'page-1', width: 800, generation: 1 })
  moveFrame(store, { frameId: 'page-2', origin: { x: 2000, y: 0 } })
  resizeFrame(store, { frameId: 'page-2', width: 430 })
  resizeFrame(store, { frameId: 'page-1', width: 1024, generation: 2 })
  expect(store.getState().origins['page-3']).toEqual(over)
})

it('keeps the width of a frame native resizes as others are configured', () => {
  const store = createCanvasStore([...both, { id: 'page-3', width: 768 }])
  resizeFrame(store, { frameId: 'page-1', width: 800, generation: 1 })
  arrangeFrames(store, [frames[0]!, { id: 'page-3', width: 768 }])
  expect(store.getState().frames).toEqual([
    { id: 'page-1', width: 800 },
    { id: 'page-3', width: 768 },
  ])
  resizeFrame(store, { frameId: 'page-1', width: 1024, generation: 2 })
  expect(store.getState().origins).toEqual({
    'page-1': { x: 0, y: 0 },
    'page-3': { x: 1144, y: 0 },
  })
  resizeFrame(store, { frameId: 'page-1', width: 900 })
  arrangeFrames(store, frames)
  expect(store.getState().frames).toEqual(frames)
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
    followers: {},
  })
  const placed = store.getState()
  arrangeFrames(store, frames)
  expect(store.getState()).toBe(placed)
})
