import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { getActiveEditorStore } from '../editor-store-context.js'
import {
  clearCanvas,
  showCanvasContent,
  showFrame,
} from './__tests__/frames.js'
import {
  anchorCanvasPoint,
  anchorPointer,
  placePointer,
} from './pointer-anchor.js'

const surface = () => getActiveEditorStore().getState()

const HERO = { left: 100, top: 200, width: 400, height: 100 }
const NARROW_HERO = { left: 0, top: 80, width: 300, height: 300 }

/** The canvas at half size: the desktop frame at 0 and the mobile frame at 1200, in content pixels. */
function showTwoFrames() {
  showCanvasContent({ left: 50, top: 20, width: 800, height: 600 }, 1600)
  showFrame(
    'desktop',
    { left: 50, top: 20, width: 1024, height: 600 },
    {
      nodes: { hero: HERO, empty: { left: 0, top: 0, width: 0, height: 0 } },
      scale: 0.5,
    },
  )
  showFrame(
    'mobile',
    { left: 650, top: 20, width: 375, height: 600 },
    {
      nodes: { hero: NARROW_HERO },
      scale: 0.5,
    },
  )
}

beforeEach(showTwoFrames)
afterEach(clearCanvas)

describe('anchorPointer', () => {
  it('names the node under the pointer and the share of its box', () => {
    expect(anchorPointer(surface(), 200, 145)).toEqual({
      frame: 1024,
      node: 'hero',
      x: 0.5,
      y: 0.5,
    })
  })

  it('counts pixels from the nearest frame where no node is', () => {
    expect(anchorPointer(surface(), 60, 30)).toEqual({
      frame: 1024,
      node: null,
      x: 20,
      y: 20,
    })
    expect(anchorCanvasPoint(surface(), { x: 1800, y: -10 })).toEqual({
      frame: 375,
      node: null,
      x: 600,
      y: -10,
    })
  })

  it('has nothing to anchor to without frames', () => {
    surface().iframes.clear()
    expect(anchorPointer(surface(), 200, 145)).toBeNull()
  })
})

describe('placePointer', () => {
  it('finds the node in the frame closest in width', () => {
    const anchor = { node: 'hero', x: 0.5, y: 0.5 }
    expect(placePointer(surface(), { ...anchor, frame: 1440 })).toEqual({
      x: 300,
      y: 250,
    })
    expect(placePointer(surface(), { ...anchor, frame: 600 })).toEqual({
      x: 1350,
      y: 230,
    })
  })

  it('counts pixels from the frame without a node', () => {
    expect(
      placePointer(surface(), { frame: 390, node: null, x: 20, y: -10 }),
    ).toEqual({ x: 1220, y: -10 })
  })

  it.each(['gone', 'empty'])('has no place at a node that is %s', (node) => {
    expect(
      placePointer(surface(), { frame: 1024, node, x: 0.5, y: 0.5 }),
    ).toBeNull()
  })

  it('has no place without frames', () => {
    surface().iframes.clear()
    expect(
      placePointer(surface(), { frame: 1024, node: null, x: 0, y: 0 }),
    ).toBeNull()
  })
})
