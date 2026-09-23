'use client'

import { type CSSProperties, useMemo } from 'react'

import { cx } from 'cva'

import { skeletonBar } from '#ui/shared/skeleton.js'

import { EdgeFade } from './edge-fade.js'
import { SELECT_COLUMN_ID } from './select-column.js'
import styles from './styles.module.css'

const DEFAULT_SKELETON_ROWS = 6

const SKELETON_BAR_STYLES: Array<CSSProperties> = [
  '64%',
  '82%',
  '48%',
  '72%',
  '56%',
  '90%',
  '44%',
].map((width) => ({ width }))

function skeletonBarStyle(rowIndex: number, columnIndex: number) {
  const index = (rowIndex * 3 + columnIndex * 5) % SKELETON_BAR_STYLES.length
  return SKELETON_BAR_STYLES[index]
}

interface DataGridSkeletonProps {
  rowHeight: number
  width: number
  columnIds: Array<string>
  gridTemplate: string
  columnSizeVars: CSSProperties
  rows?: number
  /** Continues loaded rows, so it draws the separator the last row leaves out. */
  continues?: boolean
}

export function DataGridSkeleton({
  rowHeight,
  width,
  columnIds,
  gridTemplate,
  columnSizeVars,
  rows = DEFAULT_SKELETON_ROWS,
  continues = false,
}: DataGridSkeletonProps) {
  const rowKeys = Array.from(
    { length: rows },
    (_, index) => `skeleton-${index}`,
  )
  const containerStyle = useMemo<CSSProperties>(
    () => ({ ...columnSizeVars, width, minWidth: '100%' }),
    [columnSizeVars, width],
  )
  const rowStyle = useMemo<CSSProperties>(
    () => ({ height: rowHeight, gridTemplateColumns: gridTemplate }),
    [rowHeight, gridTemplate],
  )
  return (
    <div
      className={cx(
        styles['skeleton'],
        continues && styles['skeletonContinues'],
      )}
      style={containerStyle}
      aria-hidden
    >
      {rowKeys.map((rowKey, rowIndex) => (
        <div key={rowKey} className={styles['skeletonRow']} style={rowStyle}>
          <EdgeFade edge="start" as="div" />
          {columnIds.map((columnId, columnIndex) => (
            <div key={columnId} className={styles['skeletonCell']}>
              {columnId !== SELECT_COLUMN_ID && (
                <span
                  className={skeletonBar()}
                  style={skeletonBarStyle(rowIndex, columnIndex)}
                />
              )}
            </div>
          ))}
          <EdgeFade edge="end" as="div" />
        </div>
      ))}
    </div>
  )
}
