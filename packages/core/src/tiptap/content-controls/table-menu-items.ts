import type { IntlShape, MessageDescriptor } from 'react-intl'

import {
  AlignHorizontalDistributeCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  ArrowUp,
  ArrowUpToLine,
  Ban,
  Columns3,
  Copy,
  Eraser,
  type LucideIcon,
  Palette,
  Rows3,
  StretchHorizontal,
  TableCellsMerge,
  TableCellsSplit,
  TableProperties,
  Trash2,
} from 'lucide-react'

import type { ColorPreset } from '#schema'
import type { LineRange, TableAxis, TableCommand } from '#tiptap/table'

import { colorNames, messages } from './content-controls.lang.js'
import {
  canCopyLines,
  canMoveLines,
  type ScreenTable,
  selectionLines,
} from './content-screen.js'

export type TableMenuItem =
  | {
      type: 'command'
      label: string
      /** One of both. */
      icon?: LucideIcon
      swatch?: string
      isDisabled?: boolean
      isDestructive?: boolean
      command: TableCommand
    }
  | { type: 'toggle'; label: string; isOn: boolean; command: TableCommand }
  | {
      type: 'submenu'
      label: string
      icon: LucideIcon
      items: readonly TableMenuItem[]
    }
  | { type: 'separator'; key: string }

export interface TableMenuSource {
  readonly table: ScreenTable
  readonly colors: readonly ColorPreset<string>[]
  readonly intl: IntlShape
}

type LineLabel = readonly [MessageDescriptor, LucideIcon]
type LineLabels = readonly [LineLabel, LineLabel]

const ROW_INSERTS: LineLabels = [
  [messages.insertAbove, ArrowUp],
  [messages.insertBelow, ArrowDown],
]
const ROW_MOVES: LineLabels = [
  [messages.moveUp, ArrowUpToLine],
  [messages.moveDown, ArrowDownToLine],
]
const COLUMN_INSERTS: LineLabels = [
  [messages.insertLeft, ArrowLeft],
  [messages.insertRight, ArrowRight],
]
const COLUMN_MOVES: LineLabels = [
  [messages.moveLeft, ArrowLeftToLine],
  [messages.moveRight, ArrowRightToLine],
]

/** For the side ahead of a line and the one after it. */
function ordered([left, right]: LineLabels, { forward }: ScreenTable) {
  return forward > 0 ? ([left, right] as const) : ([right, left] as const)
}

const separator = (key: string): TableMenuItem => ({ type: 'separator', key })

function lineEdits(
  { table, intl }: TableMenuSource,
  range: LineRange,
): TableMenuItem[] {
  const { axis, from, to } = range
  const isRow = axis === 'row'
  const inserts = isRow ? ROW_INSERTS : ordered(COLUMN_INSERTS, table)
  const moves = isRow ? ROW_MOVES : ordered(COLUMN_MOVES, table)
  const insert = ([label, icon]: LineLabel, at: number): TableMenuItem => ({
    type: 'command',
    label: intl.formatMessage(label),
    icon,
    command: { type: 'insertLine', axis, at },
  })
  const move = ([label, icon]: LineLabel, target: number): TableMenuItem => ({
    type: 'command',
    label: intl.formatMessage(label),
    icon,
    isDisabled: !canMoveLines(table, range, target),
    command: { type: 'moveLines', axis, from, to, target },
  })
  return [
    insert(inserts[0], from),
    insert(inserts[1], to + 1),
    move(moves[0], from - 1),
    move(moves[1], to + 2),
    {
      type: 'command',
      label: intl.formatMessage(messages.duplicate),
      icon: Copy,
      isDisabled: !canCopyLines(table, range),
      command: { type: 'duplicateLines', axis, from, to },
    },
  ]
}

function deleteItem(label: string, command: TableCommand): TableMenuItem {
  return { type: 'command', label, icon: Trash2, isDestructive: true, command }
}

function deleteLines(
  { intl }: TableMenuSource,
  { axis, from, to }: LineRange,
): TableMenuItem {
  const count = to - from + 1
  const label =
    axis === 'row'
      ? intl.formatMessage(messages.deleteRows, { count })
      : intl.formatMessage(messages.deleteColumns, { count })
  return deleteItem(label, { type: 'deleteLines', axis, from, to })
}

function headerItem(
  { table, intl }: TableMenuSource,
  axis: TableAxis,
): TableMenuItem {
  const isRow = axis === 'row'
  return {
    type: 'toggle',
    label: intl.formatMessage(
      isRow ? messages.headerRow : messages.headerColumn,
    ),
    isOn: isRow ? table.headerRow : table.headerColumn,
    command: { type: 'toggleHeader', axis },
  }
}

/** The labels every site has come translated. */
function colorName({ label }: ColorPreset<string>, intl: IntlShape) {
  return Object.hasOwn(colorNames, label)
    ? intl.formatMessage(colorNames[label as keyof typeof colorNames])
    : label
}

/** None for a field without colors. */
function colorItems({ colors, intl }: TableMenuSource): TableMenuItem[] {
  if (colors.length === 0) return []
  return [
    {
      type: 'submenu',
      label: intl.formatMessage(messages.color),
      icon: Palette,
      items: [
        {
          type: 'command',
          label: intl.formatMessage(messages.noColor),
          icon: Ban,
          command: { type: 'colorCells', color: null },
        },
        separator('colors'),
        ...colors.map((color): TableMenuItem => ({
          type: 'command',
          label: colorName(color, intl),
          swatch: color.swatch ?? color.value,
          command: { type: 'colorCells', color: color.value },
        })),
      ],
    },
  ]
}

function clearItem({ intl }: TableMenuSource): TableMenuItem {
  return {
    type: 'command',
    label: intl.formatMessage(messages.clear),
    icon: Eraser,
    command: { type: 'clearCells' },
  }
}

function widthItems({ intl }: TableMenuSource): TableMenuItem[] {
  return [
    {
      type: 'command',
      label: intl.formatMessage(messages.distribute),
      icon: AlignHorizontalDistributeCenter,
      command: { type: 'distributeColumns' },
    },
    {
      type: 'command',
      label: intl.formatMessage(messages.fit),
      icon: StretchHorizontal,
      command: { type: 'fitColumns' },
    },
  ]
}

/** For whole rows or columns, which are selected. */
export function linesMenu(
  source: TableMenuSource,
  range: LineRange,
): TableMenuItem[] {
  return [
    ...(range.from === 0 ? [headerItem(source, range.axis)] : []),
    ...colorItems(source),
    separator('edits'),
    ...lineEdits(source, range),
    separator('contents'),
    ...(range.axis === 'column' ? widthItems(source) : []),
    clearItem(source),
    deleteLines(source, range),
  ]
}

/** For the selected cells, or the caret's. */
export function cellsMenu(source: TableMenuSource): TableMenuItem[] {
  const { table, intl } = source
  return [
    {
      type: 'command',
      label: intl.formatMessage(messages.merge),
      icon: TableCellsMerge,
      isDisabled: !table.selection?.canMerge,
      command: { type: 'mergeCells' },
    },
    {
      type: 'command',
      label: intl.formatMessage(messages.split),
      icon: TableCellsSplit,
      isDisabled: !table.selection?.canSplit,
      command: { type: 'splitCell' },
    },
    {
      type: 'command',
      label: intl.formatMessage(messages.headerCell),
      icon: TableProperties,
      command: { type: 'toggleHeaderCells' },
    },
    ...colorItems(source),
    separator('cells'),
    clearItem(source),
  ]
}

function linesSubmenu(
  source: TableMenuSource,
  axis: TableAxis,
): TableMenuItem[] {
  const range = selectionLines(source.table, axis)
  if (!range) return []
  const isRow = axis === 'row'
  return [
    {
      type: 'submenu',
      label: source.intl.formatMessage(isRow ? messages.row : messages.column),
      icon: isRow ? Rows3 : Columns3,
      items: [
        ...lineEdits(source, range),
        separator(axis),
        deleteLines(source, range),
      ],
    },
  ]
}

/** Everything the table with the caret offers. */
export function tableMenu(source: TableMenuSource): TableMenuItem[] {
  return [
    ...linesSubmenu(source, 'row'),
    ...linesSubmenu(source, 'column'),
    separator('lines'),
    headerItem(source, 'row'),
    headerItem(source, 'column'),
    separator('headers'),
    ...cellsMenu(source),
    separator('widths'),
    ...widthItems(source),
    deleteItem(source.intl.formatMessage(messages.deleteTable), {
      type: 'deleteTable',
    }),
  ]
}
