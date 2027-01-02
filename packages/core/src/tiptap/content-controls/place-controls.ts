import type { BlockGeometry } from '#tiptap/blocks'
import type { CellPlace, LineRange, TableAxis } from '#tiptap/table'

import {
  bottomOf,
  type Box,
  boxAround,
  contains,
  endOf,
  type Forward,
  keptIn,
  leftFrom,
  middleOf,
  overlap,
  type Point,
  reachingOut,
  startOf,
} from './box.js'
import {
  blockAt,
  cellAt,
  type ContentScreen,
  countOf,
  rectOfLines,
  type ScreenTable,
  selectedLines,
  selectedTable,
  selectionLines,
  selectionRect,
  tableAt,
} from './content-screen.js'

export type Growth = 'rows' | 'columns' | 'both'

/** What a press beside or on the edited content takes; blocks and tables go by their ids. */
export type ContentTarget =
  | { type: 'insert'; block: number }
  | { type: 'lines'; table: number; range: LineRange }
  | { type: 'grow'; table: number; growth: Growth }
  /** The boundary after a column. */
  | { type: 'border'; table: number; column: number }
  /** Extends the selected cells from the corner opposite to `end`. */
  | { type: 'knob'; table: number; end: boolean }
  /** Opens the menu of the selected cells, or of the caret's. */
  | { type: 'cells'; table: number }

export interface ContentControl {
  readonly target: ContentTarget
  readonly rect: Box
}

export interface ControlMetrics {
  readonly tag: { width: number; height: number }
  /** A line handle along its line and across it. */
  readonly handle: { width: number; height: number }
  /** The growth bars' thickness and distance to the table. */
  readonly bar: number
  readonly barGap: number
  /** The length of a bar that does not go along the whole table. */
  readonly shortBar: number
  readonly knob: number
  readonly menu: number
  /** How far from a column's boundary it is taken. */
  readonly border: number
  readonly isTouch: boolean
}

const POINTER: ControlMetrics = {
  tag: { width: 27, height: 20 },
  handle: { width: 26, height: 14 },
  bar: 14,
  barGap: 5,
  shortBar: 44,
  knob: 0,
  menu: 18,
  border: 4,
  isTouch: false,
}

const TOUCH: ControlMetrics = {
  tag: { width: 30, height: 23 },
  handle: { width: 34, height: 16 },
  bar: 18,
  barGap: -7,
  shortBar: 44,
  knob: 12,
  menu: 24,
  border: 14,
  isTouch: true,
}

/** Controls keep their size on screen where the content is drawn at `scale`. */
export function metricsFor(isTouch: boolean, scale: number): ControlMetrics {
  const base = isTouch ? TOUCH : POINTER
  const { tag, handle } = base
  const size = ({ width, height }: ControlMetrics['tag']) => ({
    width: width / scale,
    height: height / scale,
  })
  return {
    tag: size(tag),
    handle: size(handle),
    bar: base.bar / scale,
    barGap: base.barGap / scale,
    shortBar: base.shortBar / scale,
    knob: base.knob / scale,
    menu: base.menu / scale,
    border: base.border / scale,
    isTouch,
  }
}

/** What a pointer brings up the controls of; a finger's follow the selection. */
export interface ContentHover {
  readonly table: number | null
  readonly cell: CellPlace | null
  readonly block: number | null
}

export const NO_HOVER: ContentHover = { table: null, cell: null, block: null }

interface Placing {
  readonly hover: ContentHover
  readonly metrics: ControlMetrics
  /** What the controls stay in; null where they may show anywhere. */
  readonly bounds: Box | null
  readonly showsInsert: boolean
}

/** Off the table, which leaves the text at its edge readable. */
const handleOffset = ({ handle }: ControlMetrics) => handle.height * 0.3

/** How far handles reach out of the table. */
const handleReach = (metrics: ControlMetrics) =>
  metrics.handle.height / 2 + handleOffset(metrics)

/** Where a pointer brings up the table's controls. */
function reachOf(table: ScreenTable, metrics: ControlMetrics): Box {
  const out = metrics.bar + metrics.barGap + metrics.border
  const inset = handleReach(metrics)
  const { shown } = table
  const bottom = Math.max(bottomOf(shown), table.visible.bottom)
  return {
    ...reachingOut(shown, table.forward, inset, out),
    y: shown.y - inset,
    height: bottom - shown.y + inset + out,
  }
}

function knobs(table: ScreenTable, rect: Box, { knob }: ControlMetrics) {
  if (knob === 0) return []
  const { id, forward } = table
  const knobAt = (end: boolean, point: Point): ContentControl => ({
    target: { type: 'knob', table: id, end },
    rect: boxAround(point, knob),
  })
  const last = { x: endOf(rect, forward), y: bottomOf(rect) }
  const first = { x: startOf(rect, forward), y: rect.y }
  return table.selection?.isCells
    ? [knobAt(true, last), knobAt(false, first)]
    : [knobAt(true, last)]
}

/** How far the menu's middle is past the end of the selection; null where it has no room. */
function menuOffset(
  { selection }: ScreenTable,
  { width, height }: Box,
  { menu, isTouch }: ControlMetrics,
) {
  if (!isTouch) return 0
  // Inside the caret's cell it leaves the next one's text its taps.
  if (!selection?.isCells) {
    return width < menu * 1.5 ? null : -Math.min(menu, width / 2)
  }
  // A low selection keeps the knob at its corner clear.
  return height < menu * 2 ? menu * 0.75 : 0
}

/** Ahead of the bar that adds columns in any row, and above the one that adds rows. */
function clearOfBars(
  button: Box,
  bars: readonly ContentControl[],
  forward: Forward,
): Box {
  const barOf = (key: string) =>
    bars.find(({ target }) => keyOf(target) === key)?.rect
  const [rows, columns] = [barOf('grow-rows'), barOf('grow-columns')]
  const gap = button.width / 8
  const past = columns
    ? (endOf(button, forward) - startOf(columns, forward)) * forward + gap
    : 0
  const ahead = { ...button, x: button.x - Math.max(past, 0) * forward }
  return rows && overlap(ahead, rows)
    ? { ...ahead, y: rows.y - gap - ahead.height }
    : ahead
}

function cellsMenuButton(
  table: ScreenTable,
  rect: Box,
  placing: Placing,
): ContentControl[] {
  const { metrics, bounds } = placing
  const offset = menuOffset(table, rect, metrics)
  // Whole lines have their handle's menu.
  if (offset === null || selectedLines(table)) return []
  const { id, forward, shown } = table
  const x = endOf(rect, forward) + forward * offset
  const around = boxAround({ x, y: middleOf(rect).y }, metrics.menu)
  const button = keptIn(around, bounds, shown)
  // It stays where it is as a pointer brings up the bars.
  const bars = growthBars(table, placing, ALL_SIDES)
  return [
    {
      target: { type: 'cells', table: id },
      rect: clearOfBars(button, bars, forward),
    },
  ]
}

function selectionControls(table: ScreenTable, placing: Placing) {
  const rect = selectionRect(table)
  if (!rect) return []
  return [
    ...knobs(table, rect, placing.metrics),
    ...cellsMenuButton(table, rect, placing),
  ]
}

function handleOf(
  range: LineRange,
  table: ScreenTable,
  { metrics, bounds }: Placing,
): ContentControl[] {
  const whole = rectOfLines(table, range)
  const lines = whole && overlap(whole, table.shown)
  if (!lines) return []
  const isRow = range.axis === 'row'
  const along = isRow ? lines.height : lines.width
  if (along < metrics.handle.height * 0.85) return []
  const length = Math.min(metrics.handle.width, along * 0.85)
  const thickness = metrics.handle.height
  const offset = handleOffset(metrics)
  const middle = middleOf(lines)
  const start = startOf(lines, table.forward) - table.forward * offset
  const rect = isRow
    ? boxAround({ x: start, y: middle.y }, thickness, length)
    : boxAround({ x: middle.x, y: lines.y - offset }, length, thickness)
  return [
    {
      target: { type: 'lines', table: table.id, range },
      rect: keptIn(rect, bounds, table.shown),
    },
  ]
}

/** The selected lines around the hovered one, else that one. */
function hoveredLines(table: ScreenTable, axis: TableAxis, cell: CellPlace) {
  const line = cell[axis]
  const selected = selectedLines(table)
  return selected?.axis === axis && selected.from <= line && line <= selected.to
    ? selected
    : { axis, from: line, to: line }
}

/** Over the hovered cell's lines or the selected ones; whole lines keep only their own. */
function handles(
  table: ScreenTable,
  hovered: CellPlace | null,
  placing: Placing,
) {
  const whole = selectedLines(table)
  return (['row', 'column'] as const).flatMap((axis) => {
    if (hovered) {
      return handleOf(hoveredLines(table, axis, hovered), table, placing)
    }
    if (whole && whole.axis !== axis) return []
    const lines = selectionLines(table, axis)
    return lines ? handleOf(lines, table, placing) : []
  })
}

interface GrowthSides {
  readonly nearRows: boolean
  readonly nearColumns: boolean
}

const ALL_SIDES: GrowthSides = { nearRows: true, nearColumns: true }

function growthSides(
  table: ScreenTable,
  { hover, metrics }: Placing,
): GrowthSides {
  if (metrics.isTouch) return ALL_SIDES
  return {
    nearRows: hover.cell?.row === countOf(table, 'row') - 1,
    nearColumns: hover.cell?.column === countOf(table, 'column') - 1,
  }
}

function barAlong(
  edge: number,
  covers: boolean,
  { isTouch, shortBar }: ControlMetrics,
) {
  return isTouch || covers ? Math.min(shortBar, edge) : edge
}

/** Where the bounds end too close to the table they lie over its edge, short enough to leave its text readable. */
function growthBars(
  table: ScreenTable,
  { metrics, bounds }: Placing,
  { nearRows, nearColumns }: GrowthSides,
): ContentControl[] {
  const { shown, forward, id } = table
  const end = endOf(shown, forward)
  const { bar, barGap, isTouch } = metrics
  const bottom = isTouch
    ? bottomOf(shown)
    : Math.max(bottomOf(shown), table.visible.bottom)
  const corner = keptIn(
    {
      x: leftFrom(end + forward * barGap, bar, forward),
      y: bottom + barGap,
      width: bar,
      height: bar,
    },
    bounds,
    shown,
  )
  const grow = (growth: Growth, rect: Box): ContentControl => ({
    target: { type: 'grow', table: id, growth },
    rect,
  })
  const middle = middleOf(shown)
  const bars: ContentControl[] = []
  if (nearRows) {
    const covers = corner.y < bottomOf(shown)
    const width = barAlong(shown.width, covers, metrics)
    const x = middle.x - width / 2
    bars.push(grow('rows', { ...corner, x, width }))
  }
  // Past the visible part the table goes on, so its last column has no edge to add after.
  const endsInView = Math.abs(endOf(table.rect, forward) - end) <= 1
  if (!endsInView || !nearColumns) return bars
  const covers = (startOf(corner, forward) - end) * forward < 0
  const height = barAlong(shown.height, covers, metrics)
  bars.push(grow('columns', { ...corner, y: middle.y - height / 2, height }))
  if (nearRows && !isTouch && !covers) bars.push(grow('both', corner))
  return bars
}

/** Every column's boundary under a pointer, else the one after the selected columns. */
function borders(table: ScreenTable, metrics: ControlMetrics) {
  const lines = selectedLines(table)
  const selected = lines?.axis === 'column' ? lines.to : null
  const { visible, rect, shown, forward, id } = table
  return table.columns.slice(1).flatMap((x, column): ContentControl[] => {
    if (metrics.isTouch && column !== selected) return []
    const isShown =
      (x >= visible.left && x <= visible.right) ||
      Math.abs(x - endOf(shown, forward)) < 1
    if (!isShown) return []
    return [
      {
        target: { type: 'border', table: id, column },
        rect: {
          ...rect,
          x: x - metrics.border,
          width: metrics.border * 2,
        },
      },
    ]
  })
}

function forwardOf(screen: ContentScreen, block: BlockGeometry): Forward {
  const table = tableAt(screen, block.id)
  return table?.forward ?? (block.isRightToLeft ? -1 : 1)
}

/** The nearest one above or below without one beside. */
function blockBeside({ blocks }: ContentScreen, { y }: Point) {
  const distances = blocks.map(({ rect }) =>
    Math.max(rect.y - y, y - bottomOf(rect), 0),
  )
  return blocks[distances.indexOf(Math.min(...distances))]
}

function hoveredBlock(
  screen: ContentScreen,
  point: Point,
  metrics: ControlMetrics,
) {
  const block = blockBeside(screen, point)
  if (!block) return null
  const { id, rect } = block
  const gutter = metrics.tag.width * 2 + metrics.handle.height
  const above = metrics.handle.height / 2
  const around = {
    ...reachingOut(rect, forwardOf(screen, block), gutter),
    y: rect.y - above,
    height: rect.height + above * 2,
  }
  return contains(around, point) ? id : null
}

/** Ahead of the block. */
function insertTag(
  screen: ContentScreen,
  id: number,
  metrics: ControlMetrics,
): ContentControl[] {
  const block = blockAt(screen, id)
  if (!block) return []
  const { rect, firstLine } = block
  const { width, height } = metrics.tag
  const forward = forwardOf(screen, block)
  const table = tableAt(screen, id)
  const gap = metrics.border + (table ? handleReach(metrics) : 0)
  const middle = table
    ? (table.rows[0]! + table.rows[1]!) / 2
    : rect.y + firstLine / 2
  const start = startOf(rect, forward) - forward * (gap + width)
  const x = leftFrom(start, width, forward)
  return [
    {
      target: { type: 'insert', block: id },
      rect: { x, y: middle - height / 2, width, height },
    },
  ]
}

function insertControls(screen: ContentScreen, { hover, metrics }: Placing) {
  const block = hover.block ?? screen.caretBlock
  return block === null ? [] : insertTag(screen, block, metrics)
}

export function hoverAt(
  screen: ContentScreen,
  point: Point,
  metrics: ControlMetrics,
): ContentHover {
  const table = screen.tables.find((each) =>
    contains(reachOf(each, metrics), point),
  )
  return {
    table: table?.id ?? null,
    cell: table ? cellAt(table, point) : null,
    block: hoveredBlock(screen, point, metrics),
  }
}

function tableControls(table: ScreenTable, placing: Placing) {
  return [
    ...handles(table, placing.hover.cell, placing),
    ...growthBars(table, placing, growthSides(table, placing)),
    ...borders(table, placing.metrics),
  ]
}

/** Topmost first. */
export function placeControls(
  screen: ContentScreen,
  placing: Placing,
): ContentControl[] {
  const { table: id } = placing.hover
  const hovered = id === null ? undefined : tableAt(screen, id)
  const selected = selectedTable(screen)
  const table = hovered ?? selected
  return [
    ...(selected ? selectionControls(selected, placing) : []),
    ...(table ? tableControls(table, placing) : []),
    ...(placing.showsInsert ? insertControls(screen, placing) : []),
  ]
}

/** One control stays the same as it moves along the table. */
export function keyOf(target: ContentTarget) {
  switch (target.type) {
    case 'lines':
      return `lines-${target.range.axis}`
    case 'grow':
      return `grow-${target.growth}`
    case 'border':
      return `border-${target.column}`
    case 'knob':
      return target.end ? 'knob-end' : 'knob-start'
    default:
      return target.type
  }
}
