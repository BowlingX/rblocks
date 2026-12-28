import { POINTER_PUBLISH_INTERVAL_MS } from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import { createVirtualAwareness } from '@rblocks/core/internal/editor/virtual-room/virtual-awareness.js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { Point } from '#protocol'

import { sharedPointer } from './shared-pointer.js'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

const inFrame = (point: Point) => ({ frame: 1024, node: null, ...point })

function share(place: (client: Point) => Point | null = (client) => client) {
  const awareness = createVirtualAwareness(1)
  const pointer = () => awareness.getLocalState()?.['pointer']
  const shared = sharedPointer(awareness, (client) => {
    const point = place(client)
    return point && inFrame(point)
  })
  return { pointer, shared }
}

it('shares where the pointer is anchored, in the root document', () => {
  const { pointer, shared } = share(({ x, y }) => ({ x: x + 1, y: y * 2 }))
  shared.move({ x: 10, y: 20 })
  expect(pointer()).toEqual({ ...inFrame({ x: 11, y: 40 }), doc: 'root' })
})

it('shares the last of the moves within an interval once it ends', () => {
  const { pointer, shared } = share()
  shared.move({ x: 1, y: 1 })
  shared.move({ x: 2, y: 2 })
  shared.move({ x: 3, y: 3 })
  expect(pointer()).toMatchObject({ x: 1, y: 1 })
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  expect(pointer()).toMatchObject({ x: 3, y: 3 })
})

it('places the resting pointer anew once the canvas moved under it', () => {
  let offset = 0
  const { pointer, shared } = share(({ x, y }) => ({ x: x + offset, y }))
  shared.moved()
  expect(pointer()).toBeUndefined()
  shared.move({ x: 5, y: 5 })
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  offset = 100
  shared.moved()
  expect(pointer()).toMatchObject({ x: 105, y: 5 })
})

it('keeps what it shared while the pointer moves unseen, until it moves again', () => {
  let offset = 0
  const { pointer, shared } = share(({ x, y }) => ({ x: x + offset, y }))
  shared.move({ x: 5, y: 5 })
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  shared.forget()
  offset = 100
  shared.moved()
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  expect(pointer()).toMatchObject({ x: 5, y: 5 })
  shared.move({ x: 6, y: 5 })
  expect(pointer()).toMatchObject({ x: 106, y: 5 })
})

it('withdraws the pointer once it left, a pending move with it, and only what it shared', () => {
  const { pointer, shared } = share()
  shared.withdraw()
  expect(pointer()).toBeUndefined()
  shared.move({ x: 1, y: 1 })
  shared.move({ x: 2, y: 2 })
  shared.withdraw()
  expect(pointer()).toBeNull()
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  expect(pointer()).toBeNull()
})

it('withdraws the pointer while the canvas places it nowhere', () => {
  let placed = true
  const { pointer, shared } = share((client) => (placed ? client : null))
  shared.move({ x: 1, y: 1 })
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  placed = false
  shared.move({ x: 2, y: 2 })
  expect(pointer()).toBeNull()
})

it('shares a pointer that rests where it had no place once it has one', () => {
  let placed = false
  const { pointer, shared } = share((client) => (placed ? client : null))
  shared.move({ x: 3, y: 3 })
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  expect(pointer()).toBeUndefined()
  placed = true
  shared.moved()
  vi.advanceTimersByTime(POINTER_PUBLISH_INTERVAL_MS)
  expect(pointer()).toMatchObject({ x: 3, y: 3 })
})
