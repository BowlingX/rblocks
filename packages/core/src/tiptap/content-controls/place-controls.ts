import type { LineRange, TableAxis } from '#tiptap/table'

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
  type CellPlace,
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

/** What a press beside or on the edited content takes. */
export type ContentTarget =
  /** Beside the block at this index. */
  | { type: 'insert'; block: number }
  | { type: 'lines'; table: number; range: LineRange }
  | { type: 'grow'; table: number; growth: Growth }
  /** The boundary after a column. */
  | { type: 'border'; table: number; column: number }
  /** Extends the selected cells from the corner opposite to `end`. */
  | { type: 'knob'; table: number; end: boolean }
  /** Opens the menu of the selected cells. */
  | { type: 'cells'; table: number }

export interface ContentControl {
  readonly target: ContentTarget
  readonly rect: Box
}

export interface ControlMetrics {
  readonly tag: { width: number; height: number }
  /** A line handle along its line and across it. */
  readonly handle: { width: number; height: number }
  /** The growth bars' thickness, distance to the table and length; along it all without one. */
  readonly bar: number
  readonly barGap: number
  readonly barLength: number | null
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
  barLength: null,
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
  barLength: 44,
  shortBar: 44,
  knob: 12,
  menu: 24,
  border: 14,
  isTouch: true,
}

/** Controls keep their size on screen where the content is drawn at `scale`. */
export function metricsFor(isTouch: boolean, scale: number): ControlMetrics {
  const base = isTouch ? TOUCH : POINTER
  const { tag, handle, barLength } = base
  const size = ({ width, height }: ControlMetrics['tag']) => ({
    width: width / scale,
    height: height / scale,
  })
  return {
    tag: size(tag),
    handle: size(handle),
    bar: base.bar / scale,
    barGap: base.barGap / scale,
    barLength: barLength && barLength / scale,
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

function selectionControls(
  table: ScreenTable,
  metrics: ControlMetrics,
): ContentControl[] {
  const rect = selectionRect(table)
  if (!rect) return []
  const { index, forward } = table
  const isCells = table.selection?.isCells === true
  const controls: ContentControl[] = []
  if (metrics.knob > 0) {
    controls.push({
      target: { type: 'knob', table: index, end: true },
      rect: boxAround(
        { x: endOf(rect, forward), y: bottomOf(rect) },
        metrics.knob,
      ),
    })
    if (isCells) {
      controls.push({
        target: { type: 'knob', table: index, end: false },
        rect: boxAround({ x: startOf(rect, forward), y: rect.y }, metrics.knob),
      })
    }
  }
  // Whole lines have their handle's menu.
  if (!isCells || selectedLines(table)) return controls
  // A low selection keeps the knob at its corner clear.
  const gap =
    metrics.isTouch && rect.height < metrics.menu * 2 ? metrics.menu * 0.75 : 0
  const x = endOf(rect, forward) + forward * gap
  controls.push({
    target: { type: 'cells', table: index },
    rect: boxAround({ x, y: middleOf(rect).y }, metrics.menu),
  })
  return controls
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
      target: { type: 'lines', table: table.index, range },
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
    const range = whole && whole.axis !== axis ? null : whole
    const lines = range ?? (whole ? null : selectionLines(table, axis))
    return lines ? handleOf(lines, table, placing) : []
  })
}

interface GrowthSides {
  readonly nearRows: boolean
  readonly nearColumns: boolean
}

function growthSides(
  table: ScreenTable,
  { hover, metrics }: Placing,
): GrowthSides {
  if (metrics.isTouch) return { nearRows: true, nearColumns: true }
  return {
    nearRows: hover.cell?.row === countOf(table, 'row') - 1,
    nearColumns: hover.cell?.column === countOf(table, 'column') - 1,
  }
}

function barAlong(
  edge: number,
  covers: boolean,
  { barLength, shortBar }: ControlMetrics,
) {
  return Math.min(barLength ?? (covers ? shortBar : edge), edge)
}

/** Where the bounds end too close to the table they lie over its edge, short enough to leave its text readable. */
function growthBars(table: ScreenTable, placing: Placing): ContentControl[] {
  const { metrics, bounds } = placing
  const { nearRows, nearColumns } = growthSides(table, placing)
  const { shown, forward, index } = table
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
    target: { type: 'grow', table: index, growth },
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
  const { visible, rect, shown, forward, index } = table
  return table.columns.slice(1).flatMap((x, column): ContentControl[] => {
    if (metrics.isTouch && column !== selected) return []
    const isShown =
      (x >= visible.left && x <= visible.right) ||
      Math.abs(x - endOf(shown, forward)) < 1
    if (!isShown) return []
    return [
      {
        target: { type: 'border', table: index, column },
        rect: {
          ...rect,
          x: x - metrics.border,
          width: metrics.border * 2,
        },
      },
    ]
  })
}

function forwardOf(screen: ContentScreen, block: number): Forward {
  const table = tableAt(screen, block)
  return table?.forward ?? (screen.blocks[block]?.isRightToLeft ? -1 : 1)
}

/** The nearest one above or below without one beside. */
function blockBeside({ blocks }: ContentScreen, { y }: Point) {
  const distances = blocks.map(({ rect }) =>
    Math.max(rect.y - y, y - bottomOf(rect), 0),
  )
  return distances.indexOf(Math.min(...distances))
}

function hoveredBlock(
  screen: ContentScreen,
  point: Point,
  metrics: ControlMetrics,
) {
  const block = blockBeside(screen, point)
  const rect = screen.blocks[block]?.rect
  if (!rect) return null
  const gutter = metrics.tag.width * 2 + metrics.handle.height
  const above = metrics.handle.height / 2
  const around = {
    ...reachingOut(rect, forwardOf(screen, block), gutter),
    y: rect.y - above,
    height: rect.height + above * 2,
  }
  return contains(around, point) ? block : null
}

/** Ahead of the block; where that has no room, after an empty line. */
function insertTag(
  screen: ContentScreen,
  block: number,
  { metrics, bounds }: Placing,
): ContentControl[] {
  const line = screen.blocks[block]
  if (!line) return []
  const { width, height } = metrics.tag
  const forward = forwardOf(screen, block)
  const table = tableAt(screen, block)
  const gap = metrics.border + (table ? handleReach(metrics) : 0)
  const middle = table
    ? (table.rows[0]! + table.rows[1]!) / 2
    : line.rect.y + line.firstLine / 2
  const start = startOf(line.rect, forward) - forward * (gap + width)
  const tag = {
    x: leftFrom(start, width, forward),
    y: middle - height / 2,
    width,
    height,
  }
  const target = { type: 'insert', block } as const
  const hasRoom =
    !bounds || (start - startOf(bounds, forward)) * forward >= gap / 2
  if (hasRoom) return [{ target, rect: tag }]
  if (!line.isEmpty) return []
  const end = overlap(line.rect, bounds)
  if (!end) return []
  const inner = endOf(end, forward) - forward * (width + gap)
  return [{ target, rect: { ...tag, x: leftFrom(inner, width, forward) } }]
}

function insertControls(screen: ContentScreen, placing: Placing) {
  const block = placing.hover.block ?? screen.caretBlock
  return block === null ? [] : insertTag(screen, block, placing)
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
    table: table?.index ?? null,
    cell: table ? cellAt(table, point) : null,
    block: hoveredBlock(screen, point, metrics),
  }
}

function tableControls(
  table: ScreenTable,
  isHovered: boolean,
  placing: Placing,
) {
  const hover = isHovered ? placing.hover : NO_HOVER
  return [
    ...selectionControls(table, placing.metrics),
    ...handles(table, hover.cell, placing),
    ...growthBars(table, { ...placing, hover }),
    ...borders(table, placing.metrics),
  ]
}

/** Topmost first. */
export function placeControls(
  screen: ContentScreen,
  placing: Placing,
): ContentControl[] {
  const { table: index } = placing.hover
  const hovered = index === null ? undefined : tableAt(screen, index)
  const table = hovered ?? selectedTable(screen)
  return [
    ...(table ? tableControls(table, table === hovered, placing) : []),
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
