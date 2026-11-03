import { expect, it } from 'vitest'

import { BridgeError } from '#transport'

import { applyCamera, createCanvasStore, moveFrame } from './canvas-store.js'

const frames = [
  {
    id: 'page-1',
    role: 'primary',
    viewport: 'desktop',
    width: 1024,
    height: 768,
  },
] as const

it('applies cameras in seq order and ignores one that arrives late', () => {
  const store = createCanvasStore(frames)
  expect(store.getState().cameraSeq).toBeNull()
  applyCamera(store, { x: 10, y: 0, scale: 2 }, 2)
  applyCamera(store, { x: 99, y: 99, scale: 1 }, 1)
  expect(store.getState()).toMatchObject({
    cameraSeq: 2,
    transform: { x: -20, y: 0, scale: 2 },
  })
})

it('moves known frames and refuses unknown ones', () => {
  const store = createCanvasStore(frames)
  moveFrame(store, 'page-1', { x: 50, y: 60 })
  expect(store.getState().origins).toEqual({ 'page-1': { x: 50, y: 60 } })
  expect(() => moveFrame(store, 'page-9', { x: 0, y: 0 })).toThrow(BridgeError)
})
