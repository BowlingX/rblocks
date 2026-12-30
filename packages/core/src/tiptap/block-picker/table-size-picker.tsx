'use client'

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useState,
} from 'react'

import { cva } from 'cva'
import { clamp, isEqual } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type { TableSize } from '#tiptap/table'

import { Checkbox } from '#ui/form/checkbox'
import { PopoverStackBack } from '#ui/popover-stack'
import { isRightToLeft } from '#utils/is-right-to-left.js'

import { messages } from './block-picker.lang.js'
import styles from './block-picker.module.css'

const LINES = 8
const CELLS = Array.from({ length: LINES * LINES }, (_, index) => ({
  row: Math.floor(index / LINES),
  column: index % LINES,
}))

const STEPS: Readonly<Record<string, TableSize>> = {
  ArrowUp: { rows: -1, columns: 0 },
  ArrowDown: { rows: 1, columns: 0 },
  ArrowLeft: { rows: 0, columns: -1 },
  ArrowRight: { rows: 0, columns: 1 },
}

const lineIn = (line: number) => clamp(line, 1, LINES)

function sizeAt(
  grid: HTMLElement,
  { clientX, clientY }: { clientX: number; clientY: number },
): TableSize {
  const { left, right, top, width, height } = grid.getBoundingClientRect()
  const along = isRightToLeft(grid) ? right - clientX : clientX - left
  return {
    rows: lineIn(Math.ceil(((clientY - top) / height) * LINES)),
    columns: lineIn(Math.ceil((along / width) * LINES)),
  }
}

const cell = cva({
  base: styles['cell'],
  variants: {
    isIn: { true: styles['isIn'] },
    isHeader: { true: null },
  },
  compoundVariants: [{ isIn: true, isHeader: true, class: styles['isHeader'] }],
})

interface TableSizePickerProps {
  onPick: (size: TableSize, header: boolean) => void
}

/** A page with a grid to point out how large a new table is; the arrow keys change it too. */
export function TableSizePicker({ onPick }: TableSizePickerProps) {
  const intl = useIntl()
  const [{ rows, columns }, setSize] = useState<TableSize>({
    rows: 3,
    columns: 3,
  })
  const [hasHeader, setHasHeader] = useState(true)

  const handlePointer = useCallback((event: PointerEvent<HTMLElement>) => {
    const pointed = sizeAt(event.currentTarget, event)
    setSize((size) => (isEqual(size, pointed) ? size : pointed))
  }, [])
  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const forward = isRightToLeft(event.currentTarget) ? -1 : 1
    setSize((size) => ({
      rows: lineIn(size.rows + step.rows),
      columns: lineIn(size.columns + step.columns * forward),
    }))
  }, [])
  const handleClick = useCallback(
    () => onPick({ rows, columns }, hasHeader),
    [onPick, rows, columns, hasHeader],
  )

  return (
    <div className={styles['sizes']}>
      <div className={styles['sizesHead']}>
        <PopoverStackBack />
        <span>{intl.formatMessage(messages.table)}</span>
        <span aria-hidden className={styles['size']}>
          {columns} × {rows}
        </span>
      </div>
      <div data-panel className={styles['sizesBody']}>
        <button
          type="button"
          aria-label={intl.formatMessage(messages.tableSize, { rows, columns })}
          className={styles['grid']}
          onPointerDown={handlePointer}
          onPointerMove={handlePointer}
          onKeyDown={handleKeyDown}
          onClick={handleClick}
        >
          {CELLS.map(({ row, column }) => (
            <span
              key={`${row}-${column}`}
              className={cell({
                isIn: row < rows && column < columns,
                isHeader: hasHeader && row === 0,
              })}
            />
          ))}
        </button>
        <Checkbox
          size="sm"
          label={intl.formatMessage(messages.headerRow)}
          checked={hasHeader}
          onCheckedChange={setHasHeader}
        />
      </div>
    </div>
  )
}
