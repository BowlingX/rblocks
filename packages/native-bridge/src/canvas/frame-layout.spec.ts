import { expect, it } from 'vitest'

import {
  arrangedOrigins,
  boundsOf,
  FRAME_GAP,
  inPrimaryFrame,
} from './frame-layout.js'

const desktop = { id: 'desktop', width: 1024 }
const tablet = { id: 'tablet', width: 768 }
const mobile = { id: 'mobile', width: 375 }

/** The origins once `before`, moved to `origins`, became `after`. */
const arranged = (
  before: (typeof desktop)[],
  after: (typeof desktop)[],
  origins = arrangedOrigins({}, [], before),
) => arrangedOrigins(origins, before, after)

it('places frames side by side in render order with their tops aligned', () => {
  expect(arranged([], [desktop, tablet, mobile])).toEqual({
    desktop: { x: 0, y: 0 },
    tablet: { x: 1024 + FRAME_GAP, y: 0 },
    mobile: { x: 1024 + 768 + 2 * FRAME_GAP, y: 0 },
  })
})

it('makes room for a frame that comes between others, and closes it again', () => {
  const both = [desktop, mobile]
  const moved = { desktop: { x: -50, y: 30 }, mobile: { x: 1100, y: 400 } }
  const all = [desktop, tablet, mobile]
  const roomy = arranged(both, all, moved)
  expect(roomy).toEqual({
    desktop: moved.desktop,
    tablet: { x: -50 + 1024 + FRAME_GAP, y: 30 },
    mobile: { x: 1100 + 768 + FRAME_GAP, y: 400 },
  })
  expect(arranged(all, both, roomy)).toEqual(moved)
})

it('puts a frame that comes first where the first one was', () => {
  expect(
    arranged([mobile], [desktop, mobile], { mobile: { x: 40, y: 10 } }),
  ).toEqual({
    desktop: { x: 40, y: 10 },
    mobile: { x: 40 + 1024 + FRAME_GAP, y: 10 },
  })
})

it('moves only the frames right of one that changes its width', () => {
  const frames = [desktop, tablet, mobile]
  const origins = {
    desktop: { x: 0, y: 0 },
    tablet: { x: 1200, y: 50 },
    mobile: { x: 200, y: 2000 },
  }
  const wider = { ...desktop, width: 1440 }
  expect(arranged(frames, [wider, tablet, mobile], origins)).toEqual({
    ...origins,
    tablet: { x: 1200 + 416, y: 50 },
  })
})

it('arranges frames that come, go and change their width at once', () => {
  const wide = { ...mobile, width: 1440 }
  const fresh = { id: 'fresh', width: 375 }
  expect(arranged([tablet, wide], [desktop, mobile, fresh])).toEqual({
    desktop: { x: 0, y: 0 },
    mobile: { x: 1024 + FRAME_GAP, y: 0 },
    fresh: { x: 1024 + 375 + 2 * FRAME_GAP, y: 0 },
  })
})

it('bounds rects, and nothing without rects', () => {
  expect(
    boundsOf([
      { x: 0, y: 10, width: 100, height: 50 },
      { x: 150, y: -20, width: 50, height: 40 },
    ]),
  ).toEqual({ x: 0, y: -20, width: 200, height: 80 })
  expect(boundsOf([])).toBeNull()
})

it('keeps the rects in the primary frame, else every rect', () => {
  const frames = [
    { id: 'desktop', role: 'primary' as const },
    { id: 'mobile', role: 'secondary' as const },
  ]
  const wide = {
    frameId: 'desktop',
    rect: { x: 0, y: 900, width: 1, height: 1 },
  }
  const narrow = {
    frameId: 'mobile',
    rect: { x: 1144, y: 10, width: 1, height: 1 },
  }
  expect(inPrimaryFrame(frames, [narrow, wide])).toEqual([wide])
  expect(inPrimaryFrame(frames, [narrow])).toEqual([narrow])
  expect(inPrimaryFrame([frames[1]!], [narrow, wide])).toEqual([narrow, wide])
})

it('passes over a primary rect without an area, where the node is hidden', () => {
  const frames = [
    { id: 'desktop', role: 'primary' as const },
    { id: 'mobile', role: 'secondary' as const },
  ]
  const hidden = {
    frameId: 'desktop',
    rect: { x: 0, y: 0, width: 0, height: 0 },
  }
  const shown = {
    frameId: 'mobile',
    rect: { x: 1144, y: 10, width: 300, height: 40 },
  }
  expect(inPrimaryFrame(frames, [hidden, shown])).toEqual([shown])
  expect(inPrimaryFrame(frames, [hidden])).toEqual([hidden])
})
