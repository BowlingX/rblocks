import { VIEWPORT_WIDTHS } from '@rblocks/core/ui/viewport-presets'
import { describe, expect, it } from 'vitest'

import {
  INITIAL_VISIBLE_FRACTION,
  MAX_INLINE_HEIGHT,
  MIN_HEIGHT,
  MIN_ZOOM,
  TOOLBAR_HEIGHT,
  inlineHeight,
  inlinePlacement,
  sizeReport,
  stateReport,
} from './inline-size.js'

const frame = {
  toolbarHeight: TOOLBAR_HEIGHT,
  pageWidth: VIEWPORT_WIDTHS.desktop,
}

describe('inlineHeight', () => {
  it('scales the content height to the container width', () => {
    expect(inlineHeight(512, 800, frame)).toBe(400 + TOOLBAR_HEIGHT)
  })

  it('never upscales', () => {
    expect(inlineHeight(2048, 300, frame)).toBe(300 + TOOLBAR_HEIGHT)
  })

  it('grows with the page until the cap, where the initial view still fits a third', () => {
    expect(inlineHeight(512, 1400, frame)).toBe(700 + TOOLBAR_HEIGHT)
    expect(inlineHeight(512, 3600, frame)).toBe(MAX_INLINE_HEIGHT)
    expect(
      inlinePlacement(
        { width: 512, height: MAX_INLINE_HEIGHT },
        3600,
        frame,
        INITIAL_VISIBLE_FRACTION,
      ).scale,
    ).toBe(0.5)
  })

  it('caps long pages and floors short ones', () => {
    expect(inlineHeight(1024, 5000, frame)).toBe(MAX_INLINE_HEIGHT)
    expect(inlineHeight(1024, 10, frame)).toBe(MIN_HEIGHT)
  })
})

describe('inlinePlacement', () => {
  it('fits the page to the width when the height allows', () => {
    expect(inlinePlacement({ width: 512, height: 1000 }, 800, frame)).toEqual({
      x: 0,
      y: TOOLBAR_HEIGHT,
      scale: 0.5,
    })
  })

  it('fits a long page into the available height and centres it', () => {
    const placement = inlinePlacement(
      { width: 1024, height: TOOLBAR_HEIGHT + 400 },
      4000,
      frame,
    )
    expect(placement.scale).toBe(0.1)
    expect(placement.x).toBe((1024 - 102.4) / 2)
  })

  it('keeps a third of a long page visible for the initial view', () => {
    const size = { width: 1024, height: TOOLBAR_HEIGHT + 400 }
    expect(
      inlinePlacement(size, 4000, frame, INITIAL_VISIBLE_FRACTION).scale,
    ).toBeCloseTo(0.3)
    expect(
      inlinePlacement(size, 600, frame, INITIAL_VISIBLE_FRACTION).scale,
    ).toBe(1)
  })

  it('never scales below the canvas minimum', () => {
    expect(inlinePlacement({ width: 600, height: 40 }, 2000, frame).scale).toBe(
      MIN_ZOOM,
    )
  })

  it('centres a page narrower than the container at full scale', () => {
    expect(inlinePlacement({ width: 1224, height: 2000 }, 100, frame)).toEqual({
      x: 100,
      y: TOOLBAR_HEIGHT,
      scale: 1,
    })
  })
})

describe('sizeReport', () => {
  it('waits for a measured, ready page', () => {
    expect(sizeReport(700, null, true, frame)).toBeNull()
    expect(sizeReport(700, 400, false, frame)).toBeNull()
    expect(sizeReport(0, 400, true, frame)).toBeNull()
  })

  it('treats a scrollbar-sized width change as the same report', () => {
    const before = sizeReport(700, 400, true, frame)!
    expect(sizeReport(688, 400, true, frame)).toEqual(before)
    expect(sizeReport(500, 400, true, frame)).not.toEqual(before)
  })
})

describe('stateReport', () => {
  it('floors a short state and follows a message that wraps', () => {
    expect(stateReport(700, 100).height).toBe(MIN_HEIGHT)
    expect(stateReport(700, 240.4).height).toBe(241)
  })

  it('treats a scrollbar-sized width change as the same report', () => {
    expect(stateReport(688, 100)).toEqual(stateReport(700, 100))
    expect(stateReport(500, 100)).not.toEqual(stateReport(700, 100))
    expect(stateReport(700, 240)).not.toEqual(stateReport(700, 100))
  })
})
