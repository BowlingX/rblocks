import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import {
  cellsSelection,
  screenTable,
} from '#tiptap/__fixtures__/screen-table.js'
import { cellColors } from '#tiptap/table'

import type { ScreenTable } from './content-screen.js'

import {
  cellsMenu,
  linesMenu,
  tableMenu,
  type TableMenuItem,
} from './table-menu-items.js'

const intl = createIntl({ locale: 'en', onError: () => {} })
const sourceOf = (table: ScreenTable, colors = cellColors({})) => ({
  table,
  colors,
  intl,
})
const row = (index: number) =>
  ({ axis: 'row', from: index, to: index }) as const
const column = (index: number) =>
  ({ axis: 'column', from: index, to: index }) as const

const labels = (items: readonly TableMenuItem[]) =>
  items.map((item) => (item.type === 'separator' ? '-' : item.label))

function commandOf(items: readonly TableMenuItem[], label: string) {
  const item = items.find((each) => 'label' in each && each.label === label)
  if (item?.type !== 'command') throw new Error(`${label} missing`)
  return item
}

describe('the menu of lines', () => {
  it('toggles the header from the first line only', () => {
    expect(linesMenu(sourceOf(screenTable()), row(0))[0]).toMatchObject({
      type: 'toggle',
      label: 'Header row',
      isOn: true,
    })
    expect(labels(linesMenu(sourceOf(screenTable()), row(1)))).toEqual([
      'Color',
      '-',
      'Insert above',
      'Insert below',
      'Move up',
      'Move down',
      'Duplicate',
      '-',
      'Clear contents',
      'Delete row',
    ])
  })

  it('moves lines only as far as the table goes', () => {
    const items = linesMenu(sourceOf(screenTable()), row(3))
    expect(commandOf(items, 'Move down').isDisabled).toBe(true)
    expect(commandOf(items, 'Move up')).toMatchObject({
      isDisabled: false,
      command: { type: 'moveLines', from: 3, to: 3, target: 2 },
    })
  })

  it('names the sides of a column as they show', () => {
    const table = screenTable({ forward: -1 })
    const items = linesMenu(sourceOf(table), column(1))
    expect(commandOf(items, 'Insert right').command).toMatchObject({ at: 1 })
    expect(commandOf(items, 'Insert left').command).toMatchObject({ at: 2 })
  })

  it('does not duplicate part of a merged cell', () => {
    const table = screenTable({ joinedRows: [2] })
    const items = linesMenu(sourceOf(table), row(1))
    expect(commandOf(items, 'Duplicate').isDisabled).toBe(true)
  })

  it('counts the lines it deletes', () => {
    const items = linesMenu(sourceOf(screenTable()), {
      axis: 'row',
      from: 1,
      to: 2,
    })
    expect(labels(items)).toContain('Delete 2 rows')
  })
})

describe('the menu of cells', () => {
  it('offers what the selection allows', () => {
    const table = screenTable({ selection: cellsSelection(1, 0, 2, 2) })
    const items = cellsMenu(sourceOf(table))
    expect(commandOf(items, 'Merge cells').isDisabled).toBe(false)
    expect(commandOf(items, 'Split cell').isDisabled).toBe(true)
  })

  it('has no colors for a field without any', () => {
    expect(labels(cellsMenu(sourceOf(screenTable(), [])))).not.toContain(
      'Color',
    )
  })

  it("keeps the names of a field's own colors", () => {
    const colors = [{ label: 'Sand', value: '#d6be96' }]
    const menu = cellsMenu(sourceOf(screenTable(), colors))
    const submenu = menu.find((item) => item.type === 'submenu')
    expect(labels(submenu?.items ?? [])).toEqual(['No color', '-', 'Sand'])
  })
})

it('has the lines of the caret in the menu of the whole table', () => {
  const table = screenTable({ selection: cellsSelection(2, 1) })
  const [rows, columns] = tableMenu(sourceOf(table))
  expect(rows).toMatchObject({ type: 'submenu', label: 'Row' })
  expect(columns).toMatchObject({ type: 'submenu', label: 'Column' })
  expect(labels(tableMenu(sourceOf(screenTable())))).not.toContain('Row')
})
