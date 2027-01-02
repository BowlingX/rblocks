import { describe, expect, it } from 'vitest'

import {
  caretSelection,
  cellsSelection,
  screenTable,
} from '#tiptap/__fixtures__/screen-table.js'

import type { ContentScreen, ScreenTable } from './content-screen.js'

import {
  bottomOf,
  type Box,
  boxAround,
  middleOf,
  overlap,
  rightOf,
} from './box.js'
import {
  hoverAt,
  keyOf,
  metricsFor,
  NO_HOVER,
  placeControls,
} from './place-controls.js'

const POINTER = metricsFor(false, 1)
const TOUCH = metricsFor(true, 1)

const screenOf = (...tables: ScreenTable[]): ContentScreen => ({
  blocks: tables.map(({ id, rect }) => ({
    id,
    rect,
    firstLine: 40,
    isEmpty: false,
    isRightToLeft: false,
  })),
  tables,
  caretBlock: null,
})

interface Placed {
  at?: [x: number, y: number]
  metrics?: typeof POINTER
  bounds?: Box | null
}

/** The controls by key while the pointer rests at a point. */
function controlsOf(
  tables: ScreenTable | ScreenTable[],
  { at, metrics = POINTER, bounds = null }: Placed = {},
) {
  const screen = screenOf(...[tables].flat())
  const hover = at ? hoverAt(screen, { x: at[0], y: at[1] }, metrics) : NO_HOVER
  const placed = placeControls(screen, {
    hover,
    metrics,
    bounds,
    showsInsert: false,
  })
  return new Map(placed.map(({ target, rect }) => [keyOf(target), rect]))
}

const withoutBorders = (controls: Map<string, Box>) =>
  [...controls.keys()].filter((key) => !key.startsWith('border'))

describe('controls under a pointer', () => {
  it('stands a handle at the hovered row and column', () => {
    const controls = controlsOf(screenTable(), { at: [150, 160] })
    expect(withoutBorders(controls)).toEqual(['lines-row', 'lines-column'])
    const row = controls.get('lines-row')!
    expect(row.y + row.height / 2).toBe(160)
    expect(row.x).toBeLessThan(100)
    const column = controls.get('lines-column')!
    expect(column.x + column.width / 2).toBe(150)
    expect(column.y).toBeLessThan(100)
  })

  it('shows none away from the table', () => {
    expect(controlsOf(screenTable(), { at: [600, 600] }).size).toBe(0)
  })

  it('adds lines after the last row and column', () => {
    const inLastRow = controlsOf(screenTable(), { at: [150, 250] })
    expect(withoutBorders(inLastRow)).toContain('grow-rows')
    expect(withoutBorders(inLastRow)).not.toContain('grow-columns')
    const inCorner = controlsOf(screenTable(), { at: [350, 250] })
    expect(withoutBorders(inCorner)).toEqual(
      expect.arrayContaining(['grow-rows', 'grow-columns', 'grow-both']),
    )
  })

  it('keeps the bars while the pointer is on them', () => {
    const bar = controlsOf(screenTable(), { at: [150, 250] }).get('grow-rows')!
    const onBar = controlsOf(screenTable(), {
      at: [bar.x + 5, bottomOf(bar) - 1],
    })
    expect(onBar.has('grow-rows')).toBe(true)
  })

  it('takes every column boundary', () => {
    const controls = controlsOf(screenTable(), { at: [150, 160] })
    expect(
      [...controls.keys()].filter((key) => key.startsWith('border')),
    ).toEqual(['border-0', 'border-1', 'border-2'])
  })

  it('mirrors in a table from right to left', () => {
    const controls = controlsOf(screenTable({ forward: -1 }), {
      at: [150, 250],
    })
    expect(controls.get('lines-row')!.x).toBeGreaterThan(390)
    expect(rightOf(controls.get('grow-columns')!)).toBeLessThan(100)
  })

  it('has no bar after a last column that is scrolled out', () => {
    const table = screenTable({
      shown: { x: 100, y: 100, width: 220, height: 160 },
      visible: { left: 100, right: 320, bottom: 260 },
    })
    const controls = controlsOf(table, { at: [310, 250] })
    expect(controls.has('grow-columns')).toBe(false)
    expect(controls.has('border-2')).toBe(false)
  })
})

describe('controls in tight bounds', () => {
  const bounds = { x: 95, y: 95, width: 310, height: 170 }

  it('keeps all of them inside', () => {
    const table = screenTable({ selection: caretSelection(1, 2) })
    const controls = controlsOf(table, { at: [350, 250], bounds })
    for (const key of ['cells', 'lines-row', 'lines-column', 'grow-rows']) {
      const rect = controls.get(key)!
      expect(rect.x).toBeGreaterThanOrEqual(bounds.x)
      expect(rect.y).toBeGreaterThanOrEqual(bounds.y)
      expect(rightOf(rect)).toBeLessThanOrEqual(rightOf(bounds))
      expect(bottomOf(rect)).toBeLessThanOrEqual(bottomOf(bounds))
    }
  })

  it('shortens bars over the table and leaves out the corner', () => {
    const controls = controlsOf(screenTable(), { at: [350, 250], bounds })
    expect(controls.get('grow-rows')!.width).toBe(44)
    expect(controls.get('grow-columns')!.height).toBe(44)
    expect(controls.has('grow-both')).toBe(false)
  })
})

describe('controls of the selection', () => {
  it('opens a menu at the end of selected cells', () => {
    const table = screenTable({ selection: cellsSelection(1, 0, 2, 2) })
    const button = controlsOf(table).get('cells')!
    expect(button.x + button.width / 2).toBe(300)
    expect(button.y + button.height / 2).toBe(180)
  })

  it('opens a menu at the end of the cell with the caret', () => {
    const table = screenTable({ selection: caretSelection(1, 0) })
    const button = controlsOf(table).get('cells')!
    expect(middleOf(button)).toEqual({ x: 200, y: 160 })
  })

  it('keeps the menu while the pointer is over another table', () => {
    const edited = screenTable({ selection: caretSelection(1, 0) })
    const other = screenTable({ id: 2, top: 400 })
    const controls = controlsOf([edited, other], { at: [150, 460] })
    expect(middleOf(controls.get('cells')!)).toEqual({ x: 200, y: 160 })
    expect(middleOf(controls.get('lines-row')!).y).toBe(460)
  })

  it('keeps the menu beside the bars, which it does not move for', () => {
    const table = screenTable({ selection: caretSelection(1, 2) })
    for (const bounds of [null, { x: 95, y: 95, width: 310, height: 170 }]) {
      const hovered = controlsOf(table, { at: [350, 160], bounds })
      const button = hovered.get('cells')!
      expect(overlap(button, hovered.get('grow-columns')!)).toBeNull()
      expect(controlsOf(table, { bounds }).get('cells')).toEqual(button)
    }
  })

  it('leaves whole rows to their handle', () => {
    const table = screenTable({ selection: cellsSelection(1, 0, 2, 3) })
    expect(withoutBorders(controlsOf(table))).toEqual(['lines-row'])
    const handle = controlsOf(table).get('lines-row')!
    expect(handle.y + handle.height / 2).toBe(180)
  })

  it('gives a finger knobs, bars and the border of a selected column', () => {
    const cells = screenTable({ selection: cellsSelection(1, 1) })
    expect(withoutBorders(controlsOf(cells, { metrics: TOUCH }))).toEqual([
      'knob-end',
      'knob-start',
      'cells',
      'lines-row',
      'lines-column',
      'grow-rows',
      'grow-columns',
    ])
    const column = screenTable({ selection: cellsSelection(0, 1, 4, 1) })
    expect(controlsOf(column, { metrics: TOUCH }).has('border-1')).toBe(true)
    expect(controlsOf(column, { metrics: TOUCH }).has('border-0')).toBe(false)
  })
})

describe('the menu of a cell under a finger', () => {
  const asWideAsTheTable = { x: 99, y: 0, width: 302, height: 600 }
  const cells = [0, 1, 2, 3].flatMap((row) =>
    [0, 1, 2].map((column) => ({ row, column })),
  )
  const cases = [24, 40].flatMap((rowHeight) =>
    ([1, -1] as const).flatMap((forward) =>
      [false, true].map((isCells) => ({ rowHeight, forward, isCells })),
    ),
  )

  it.each(cases)(
    'is clear of the other controls: %o',
    ({ rowHeight, forward, isCells }) => {
      for (const { row, column } of cells) {
        const selection = { ...cellsSelection(row, column), isCells }
        const table = screenTable({ rowHeight, forward, selection })
        for (const bounds of [null, asWideAsTheTable]) {
          const controls = controlsOf(table, { metrics: TOUCH, bounds })
          const button = controls.get('cells')!
          controls.delete('cells')
          const withoutCorners = boxAround(middleOf(button), button.width - 8)
          const covered = [...controls].filter(([, rect]) =>
            overlap(rect, withoutCorners),
          )
          expect(covered, `cell ${row}/${column}`).toEqual([])
        }
      }
    },
  )

  it('has no menu where too little of the cell with the caret shows', () => {
    const scrolled = (width: number) =>
      screenTable({
        selection: caretSelection(1, 0),
        shown: { x: 200 - width, y: 100, width: 200 + width, height: 160 },
      })
    expect(controlsOf(scrolled(10), { metrics: TOUCH }).has('cells')).toBe(
      false,
    )
    const button = controlsOf(scrolled(40), { metrics: TOUCH }).get('cells')!
    expect(button.x).toBeGreaterThanOrEqual(160)
  })

  it('leaves the next cell its taps beside the caret', () => {
    const table = screenTable({ selection: caretSelection(1, 0) })
    const button = controlsOf(table, { metrics: TOUCH }).get('cells')!
    expect(rightOf(button)).toBeLessThan(200)
  })
})

describe('the tag that adds blocks', () => {
  const line = { x: 100, y: 100, width: 300, height: 60 }
  const screenWith = (block: Partial<ContentScreen['blocks'][number]>) => ({
    blocks: [
      {
        id: 2,
        rect: line,
        firstLine: 20,
        isEmpty: false,
        isRightToLeft: false,
        ...block,
      },
    ],
    tables: [],
    caretBlock: 2,
  })
  const tagIn = (screen: ContentScreen) =>
    placeControls(screen, {
      hover: NO_HOVER,
      metrics: POINTER,
      bounds: null,
      showsInsert: true,
    }).at(0)?.rect

  it('stands ahead of the first line of the block', () => {
    const tag = tagIn(screenWith({}))!
    expect(rightOf(tag)).toBeLessThan(line.x)
    expect(tag.y + tag.height / 2).toBe(110)
  })

  it('stands on the other side of text from right to left', () => {
    expect(tagIn(screenWith({ isRightToLeft: true }))!.x).toBeGreaterThan(400)
  })

  it('follows the hovered block', () => {
    const screen = screenOf(screenTable())
    const hover = hoverAt(screen, { x: 80, y: 180 }, POINTER)
    expect(hover.block).toBe(1)
    expect(hoverAt(screen, { x: 80, y: 600 }, POINTER).block).toBeNull()
  })
})

it('draws controls larger where the content is drawn smaller', () => {
  expect(metricsFor(false, 0.5).handle).toEqual({ width: 52, height: 28 })
})
