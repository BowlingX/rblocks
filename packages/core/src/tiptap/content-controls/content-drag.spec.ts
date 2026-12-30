import { describe, expect, it } from 'vitest'

import type { LineRange, TableCommand } from '#tiptap/table'

import {
  cellsSelection,
  screenTable,
} from '#tiptap/__fixtures__/screen-table.js'

import type { ScreenTable } from './content-screen.js'
import type { ContentTarget, Growth } from './place-controls.js'

import { dragCommand, dragOf } from './content-drag.js'

/** What a drag from the middle of the page by some pixels does to the table. */
function dropped(
  table: ScreenTable,
  target: ContentTarget,
  x: number,
  y: number,
): TableCommand | null {
  const screen = { blocks: [], tables: [table], caretBlock: null }
  const start = { x: 200, y: 200 }
  const drag = dragOf(target, screen, start)!
  const point = { x: start.x + x, y: start.y + y }
  return dragCommand({ ...drag, point }, screen)
}

const lines = (axis: LineRange['axis'], from: number, to = from) =>
  ({ type: 'lines', table: 1, range: { axis, from, to } }) as const
const grow = (growth: Growth) => ({ type: 'grow', table: 1, growth }) as const

it('does nothing once someone else added a line', () => {
  const start = { x: 200, y: 200 }
  const at = (table: ScreenTable) => ({
    blocks: [],
    tables: [table],
    caretBlock: null,
  })
  const drag = dragOf(lines('row', 0), at(screenTable()), start)!
  const dragged = { ...drag, point: { x: 200, y: 275 } }
  expect(dragCommand(dragged, at(screenTable()))).not.toBeNull()
  expect(dragCommand(dragged, at(screenTable({ rowCount: 5 })))).toBeNull()
})

describe('dragged lines', () => {
  it('land at the boundary nearest to their middle', () => {
    expect(dropped(screenTable(), lines('row', 0), 0, 75)).toEqual({
      type: 'moveLines',
      axis: 'row',
      from: 0,
      to: 0,
      target: 2,
    })
  })

  it('stay where they are after a short way', () => {
    expect(dropped(screenTable(), lines('row', 1), 0, 30)).toBeNull()
  })

  it('never cut merged cells', () => {
    const joined = screenTable({ joinedRows: [2] })
    expect(dropped(joined, lines('row', 0), 0, 75)).toBeNull()
    expect(dropped(joined, lines('row', 1), 0, 75)).toBeNull()
    expect(dropped(joined, lines('row', 0), 0, 110)).toMatchObject({
      target: 3,
    })
  })

  it('move the other way in a table from right to left', () => {
    const table = screenTable({ forward: -1 })
    expect(dropped(table, lines('column', 0), -160, 0)).toMatchObject({
      target: 2,
    })
  })
})

describe('dragged growth', () => {
  it('adds a line for each step from its half on', () => {
    expect(dropped(screenTable(), grow('rows'), 0, 95)).toEqual({
      type: 'setSize',
      rows: 6,
      columns: 3,
    })
    expect(dropped(screenTable(), grow('rows'), 0, 15)).toBeNull()
    expect(dropped(screenTable(), grow('both'), 100, 40)).toMatchObject({
      rows: 5,
      columns: 4,
    })
  })

  it('takes away empty lines only', () => {
    expect(dropped(screenTable(), grow('rows'), 0, -400)).toBeNull()
    const table = screenTable({ emptyRows: 2 })
    expect(dropped(table, grow('rows'), 0, -400)).toMatchObject({ rows: 2 })
    const empty = screenTable({ emptyRows: 4 })
    expect(dropped(empty, grow('rows'), 0, -400)).toMatchObject({ rows: 1 })
  })

  it('stops at fifty lines', () => {
    expect(dropped(screenTable(), grow('rows'), 0, 9000)).toMatchObject({
      rows: 50,
    })
  })
})

it('resizes a column down to its least width', () => {
  const border = { type: 'border', table: 1, column: 1 } as const
  expect(dropped(screenTable(), border, 25, 0)).toEqual({
    type: 'resizeColumn',
    column: 1,
    width: 125,
  })
  expect(dropped(screenTable(), border, -300, 0)).toMatchObject({ width: 48 })
  expect(dropped(screenTable({ forward: -1 }), border, -25, 0)).toMatchObject({
    width: 125,
  })
})

it('extends the selection from the corner opposite to the knob', () => {
  const table = screenTable({ selection: cellsSelection(1, 1) })
  const knob = (end: boolean) => ({ type: 'knob', table: 1, end }) as const
  expect(dropped(table, knob(true), 150, 60)).toEqual({
    type: 'selectCells',
    from: { row: 1, column: 1 },
    to: { row: 3, column: 2 },
  })
  expect(dropped(table, knob(false), -80, -90)).toMatchObject({
    from: { row: 1, column: 1 },
    to: { row: 0, column: 0 },
  })
})

it('has nothing to drag at the menu of the cells', () => {
  const screen = { blocks: [], tables: [screenTable()], caretBlock: null }
  const target = { type: 'cells', table: 1 } as const
  expect(dragOf(target, screen, { x: 0, y: 0 })).toBeNull()
})
