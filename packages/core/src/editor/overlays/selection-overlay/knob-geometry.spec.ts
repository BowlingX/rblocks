import { describe, expect, it } from 'vitest'

import type { NodeOverlayAction } from '#editor/canvas-controls/types.js'

import {
  getSpacingRegionStyle,
  getToolbarRightShift,
  knobValueFromPointer,
  partitionActions,
  shouldAnchorToolbarLeft,
  getToolbarVertical,
  shouldShowKnobs,
  snapKnobValue,
  stepKnobValue,
} from './knob-geometry.js'

const rect = { top: 100, left: 200, width: 400, height: 300 }

function action(id: string): NodeOverlayAction {
  return { id, label: id, disabled: false, run: () => {} }
}

function drag(overrides: Partial<Parameters<typeof knobValueFromPointer>[0]>) {
  return knobValueFromPointer({
    side: 'top',
    placement: 'outside',
    startValue: 10,
    startClient: { x: 0, y: 0 },
    client: { x: 0, y: 0 },
    scale: 1,
    ...overrides,
  })
}

describe('knobValueFromPointer', () => {
  it('increases outside values when dragging away from the edge', () => {
    expect(drag({ side: 'top', client: { x: 0, y: -40 } })).toBe(50)
    expect(drag({ side: 'bottom', client: { x: 0, y: 40 } })).toBe(50)
    expect(drag({ side: 'left', client: { x: -40, y: 0 } })).toBe(50)
    expect(drag({ side: 'right', client: { x: 40, y: 0 } })).toBe(50)
  })

  it('increases inside values when dragging into the node', () => {
    expect(
      drag({ placement: 'inside', side: 'top', client: { x: 0, y: 40 } }),
    ).toBe(50)
    expect(
      drag({ placement: 'inside', side: 'bottom', client: { x: 0, y: -40 } }),
    ).toBe(50)
    expect(
      drag({ placement: 'inside', side: 'left', client: { x: 40, y: 0 } }),
    ).toBe(50)
    expect(
      drag({ placement: 'inside', side: 'right', client: { x: -40, y: 0 } }),
    ).toBe(50)
  })

  it('divides the pointer delta by the canvas scale', () => {
    expect(drag({ side: 'top', client: { x: 0, y: -40 }, scale: 0.5 })).toBe(90)
    expect(drag({ side: 'top', client: { x: 0, y: -40 }, scale: 2 })).toBe(30)
  })

  it('clamps to min and max and defaults min to zero', () => {
    expect(drag({ side: 'top', client: { x: 0, y: 100 } })).toBe(0)
    expect(drag({ side: 'top', client: { x: 0, y: 100 }, min: 4 })).toBe(4)
    expect(drag({ side: 'top', client: { x: 0, y: -500 }, max: 120 })).toBe(120)
  })

  it('snaps to the configured step', () => {
    expect(drag({ side: 'top', client: { x: 0, y: -41 }, step: 4 })).toBe(52)
    expect(drag({ side: 'top', client: { x: 0, y: -41.4 } })).toBe(51)
  })
})

describe('snapKnobValue', () => {
  it('rounds to the step, or a whole number, and keeps the value within the bounds', () => {
    expect(snapKnobValue(30, { step: 4, max: 64 })).toBe(32)
    expect(snapKnobValue(29.9, { step: 4 })).toBe(28)
    expect(snapKnobValue(-8, { step: 4 })).toBe(0)
    expect(snapKnobValue(100, { max: 64 })).toBe(64)
    expect(snapKnobValue(12.4, {})).toBe(12)
    expect(snapKnobValue(-2.5, { min: -20 })).toBe(-2)
  })
})

describe('stepKnobValue', () => {
  it('steps by step size with multiplier and clamps', () => {
    expect(stepKnobValue(10, 1, { step: 4 })).toBe(14)
    expect(stepKnobValue(10, -1, { step: 4, multiplier: 10 })).toBe(0)
    expect(stepKnobValue(10, 1, { max: 12 })).toBe(11)
    expect(stepKnobValue(12, 1, { max: 12 })).toBe(12)
  })
})

describe('getSpacingRegionStyle', () => {
  it('anchors inside regions to the dragged edge', () => {
    expect(getSpacingRegionStyle('top', 'inside', 40)).toEqual({
      top: 0,
      left: 0,
      width: '100%',
      height: 40,
    })
    expect(getSpacingRegionStyle('bottom', 'inside', 40)).toEqual({
      bottom: 0,
      left: 0,
      width: '100%',
      height: 40,
    })
    expect(getSpacingRegionStyle('right', 'inside', 40)).toEqual({
      top: 0,
      right: 0,
      height: '100%',
      width: 40,
    })
  })

  it('places outside regions beyond the dragged edge', () => {
    expect(getSpacingRegionStyle('top', 'outside', 40)).toEqual({
      bottom: '100%',
      left: 0,
      width: '100%',
      height: 40,
    })
    expect(getSpacingRegionStyle('left', 'outside', 40)).toEqual({
      top: 0,
      right: '100%',
      height: '100%',
      width: 40,
    })
    expect(getSpacingRegionStyle('bottom', 'outside', 40)).toEqual({
      top: '100%',
      left: 0,
      width: '100%',
      height: 40,
    })
  })
})

describe('partitionActions', () => {
  it('keeps up to two actions inline', () => {
    expect(partitionActions([])).toEqual({ visible: [], overflow: [] })
    const two = [action('a'), action('b')]
    expect(partitionActions(two)).toEqual({ visible: two, overflow: [] })
  })

  it('collapses the rest into the overflow', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map(action)
    const { visible, overflow } = partitionActions(five)
    expect(visible.map((a) => a.id)).toEqual(['a', 'b'])
    expect(overflow.map((a) => a.id)).toEqual(['c', 'd', 'e'])
  })
})

describe('toolbar placement', () => {
  const band = { top: 0, bottom: 900 }
  const side = (r: typeof rect, b = band) => getToolbarVertical(r, b).side

  it('flips inside when the toolbar height does not fit above the node', () => {
    expect(side({ ...rect, top: 8 })).toBe('inside')
    expect(side(rect)).toBe('above')
  })

  it('accounts for the top chrome inset, not just the viewport edge', () => {
    expect(side(rect, { ...band, top: 72 })).toBe('inside')
    expect(side({ ...rect, top: 140 }, { ...band, top: 72 })).toBe('above')
  })

  it('flips below when the node top is hidden or too short to hold it', () => {
    expect(side({ ...rect, top: -200 })).toBe('below')
    expect(side({ ...rect, top: 8, height: 40 })).toBe('below')
  })

  it('pins inside to the visible top when the node spans the band', () => {
    expect(
      getToolbarVertical({ ...rect, top: -200, height: 1200 }, band),
    ).toEqual({
      side: 'inside',
      pin: 200,
    })
  })

  it('anchors left when the node right edge is too close to the viewport left', () => {
    expect(shouldAnchorToolbarLeft({ ...rect, left: 0, width: 48 }, 4)).toBe(
      true,
    )
    expect(shouldAnchorToolbarLeft(rect, 4)).toBe(false)
  })

  it('shifts the toolbar left of chrome overlapping the node right edge', () => {
    const wide = { top: 100, left: 300, width: 1100, height: 300 }
    expect(getToolbarRightShift(wide, 1440, 296)).toBe(256)
    expect(getToolbarRightShift(rect, 1440, 296)).toBe(0)
    expect(getToolbarRightShift({ ...wide, width: 40 }, 1440, 1200)).toBe(0)
  })
})

describe('shouldShowKnobs', () => {
  it('hides knobs on tiny rects', () => {
    expect(shouldShowKnobs({ ...rect, width: 40 })).toBe(false)
    expect(shouldShowKnobs({ ...rect, height: 40 })).toBe(false)
    expect(shouldShowKnobs(rect)).toBe(true)
  })
})
