import type { Node as PMNode } from '@tiptap/pm/model'

/** In CSS pixels. */
export const COLUMN_MIN_WIDTH = 48

/** For a column without a width, before the table scrolls sideways. */
export const COLUMN_AUTO_WIDTH = 96

/** `width` once every column has one, else `minWidth`. */
export interface ColumnLayout {
  readonly columns: readonly (number | null)[]
  readonly width: number | null
  readonly minWidth: number | null
}

export function columnLayout(table: PMNode): ColumnLayout {
  const columns: (number | null)[] = []
  table.firstChild?.forEach(({ attrs }) => {
    const widths = attrs['colwidth'] as (number | null)[] | null
    for (let index = 0; index < Number(attrs['colspan']); index++) {
      columns.push(widths?.[index] || null)
    }
  })
  let total = 0
  for (const width of columns) total += width ?? COLUMN_AUTO_WIDTH
  const isSized = columns.length > 0 && !columns.includes(null)
  return {
    columns,
    width: isSized ? total : null,
    minWidth: isSized ? null : total,
  }
}
