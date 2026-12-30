import type { CSSProperties } from 'react'

import type { ContentDrag } from './content-drag.js'
import type { ContentPress } from './use-content-press.js'
import type { ContentLayout } from './use-content-screen.js'

import { bottomOf, type Box, endOf, leftFrom, startOf } from './box.js'
import {
  columnStep,
  grownSize,
  landingEdge,
  liftedRect,
  resizedWidth,
  rowStep,
} from './content-drag.js'
import {
  countOf,
  edgesOf,
  rectOfLines,
  type ScreenTable,
  selectedTable,
  selectionRect,
  tableAt,
} from './content-screen.js'

export type MarkKind = 'selection' | 'landing' | 'lifted' | 'added' | 'removed'

export interface ContentMark {
  readonly kind: MarkKind
  readonly key: string
  readonly style: CSSProperties
}

/** What a drag is about to do in words, beside the pointer. */
export interface DragBadge {
  readonly text: string
  readonly style: CSSProperties
}

export const boxStyle = ({ x, y, width, height }: Box): CSSProperties => ({
  left: x,
  top: y,
  width,
  height,
})

interface MarkBox {
  readonly key?: string
  readonly box: Box | null
  /** How many rows and columns the box is ruled into. */
  readonly rows?: number
  readonly columns?: number
}

/** None without a box. */
function mark(
  kind: MarkKind,
  { key = kind, box, rows, columns }: MarkBox,
): ContentMark[] {
  if (!box) return []
  const ruled = { '--mark-rows': rows, '--mark-columns': columns }
  return [{ kind, key, style: { ...boxStyle(box), ...ruled } }]
}

function landingBox(
  drag: ContentDrag,
  table: ScreenTable,
  thickness: number,
): Box | null {
  const target = landingEdge(drag, table)
  if (target === null || drag.kind.type !== 'lines') return null
  const { axis } = drag.kind.range
  const edge = edgesOf(table, axis)[target]! - thickness / 2
  return axis === 'row'
    ? { ...table.shown, y: edge, height: thickness }
    : { ...table.shown, x: edge, width: thickness }
}

function rowGrowth(table: ScreenTable, rows: number, width: number) {
  const { shown, forward } = table
  const current = countOf(table, 'row')
  if (rows > current) {
    const added = rows - current
    const x = leftFrom(startOf(shown, forward), width, forward)
    const height = added * rowStep(table)
    const box = { x, y: bottomOf(shown), width, height }
    return mark('added', { key: 'added-rows', box, rows: added, columns: 1 })
  }
  if (rows === current) return []
  const removed = { axis: 'row', from: rows, to: current - 1 } as const
  const box = rectOfLines(table, removed)
  return mark('removed', { key: 'removed-rows', box })
}

function columnGrowth(table: ScreenTable, columns: number, wider: number) {
  const { shown, forward } = table
  const current = countOf(table, 'column')
  if (columns > current) {
    const x = leftFrom(endOf(shown, forward), wider, forward)
    const box = { ...shown, x, width: wider }
    const added = columns - current
    return mark('added', { key: 'added-columns', box, rows: 1, columns: added })
  }
  if (columns === current) return []
  const removed = { axis: 'column', from: columns, to: current - 1 } as const
  const box = rectOfLines(table, removed)
  return mark('removed', { key: 'removed-columns', box })
}

/** The lines a table grows or shrinks by. */
function growthMarks(drag: ContentDrag, table: ScreenTable) {
  const size = grownSize(drag, table)
  if (!size) return []
  const added = Math.max(size.columns - countOf(table, 'column'), 0)
  const wider = added * columnStep(table)
  return [
    ...rowGrowth(table, size.rows, table.shown.width + wider),
    ...columnGrowth(table, size.columns, wider),
  ]
}

function dragMarks(drag: ContentDrag, table: ScreenTable, scale: number) {
  return [
    ...mark('lifted', { box: liftedRect(drag, table) }),
    ...mark('landing', { box: landingBox(drag, table, 4 / scale) }),
    ...growthMarks(drag, table),
  ]
}

function badgeText(drag: ContentDrag, table: ScreenTable) {
  const width = resizedWidth(drag, table)
  if (width !== null) return `${width} px`
  const size = grownSize(drag, table)
  return size && `${size.columns} × ${size.rows}`
}

/** The selected cells' outline and what a drag is about to do. */
export function contentMarks(
  { screen, scale, metrics }: ContentLayout,
  press: ContentPress | null,
): { marks: ContentMark[]; badge: DragBadge | null } {
  const selected = selectedTable(screen)
  const isOutlined = selected?.selection?.isCells || metrics.isTouch
  const selection =
    selected && isOutlined
      ? mark('selection', { box: selectionRect(selected) })
      : []
  const drag = press?.hasMoved ? press.drag : null
  const table = drag && tableAt(screen, drag.table)
  if (!drag || !table) return { marks: selection, badge: null }
  const text = badgeText(drag, table)
  const { x, y } = drag.point
  return {
    marks: [...selection, ...dragMarks(drag, table, scale)],
    badge: text ? { text, style: { left: x, top: y } } : null,
  }
}
