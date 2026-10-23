'use client'

import { useMemo } from 'react'

import { skeletonBar } from '#ui/shared/skeleton.js'

import { DataGridSkeleton } from './data-grid-skeleton.js'
import { EdgeFade } from './edge-fade.js'
import { SELECT_COLUMN_ID, SELECT_COLUMN_WIDTH } from './select-column.js'
import styles from './styles.module.css'

const HEADER_STYLE = { width: '4rem' }
const COUNT_STYLE = { width: '3.5rem' }
const NO_COLUMN_SIZES = {}

export interface FrameSkeletonProps {
  /** Track size of each column, e.g. `minmax(0, 1fr)` or `7rem`. */
  columns: readonly string[]
  /** Leads with an empty selection column. */
  selectable?: boolean
  rowHeight?: number
  rows?: number
  /** Ends with the footer that shows a grid's count. */
  footer?: boolean
}

function skeletonColumns(columns: readonly string[], selectable: boolean) {
  const ids = columns.map((_, index) => `column-${index}`)
  const tracks = selectable ? [`${SELECT_COLUMN_WIDTH}px`, ...columns] : columns
  const gridTemplate = `0px ${tracks.join(' ')} 0px`
  return {
    ids: selectable ? [SELECT_COLUMN_ID, ...ids] : ids,
    gridTemplate,
    headerStyle: { gridTemplateColumns: gridTemplate },
  }
}

/** Placeholder for a whole grid while the code that defines its columns loads; `isLoading` covers rows once the grid renders. */
export function FrameSkeleton({
  columns,
  selectable = false,
  rowHeight = 40,
  rows,
  footer = false,
}: FrameSkeletonProps) {
  const { ids, gridTemplate, headerStyle } = useMemo(
    () => skeletonColumns(columns, selectable),
    [columns, selectable],
  )
  return (
    <div aria-hidden className={styles['frame']}>
      <div className={styles['scroller']}>
        <div className={styles['header']}>
          <div className={styles['headerRow']} style={headerStyle}>
            <EdgeFade edge="start" as="div" />
            {ids.map((id) => (
              <div key={id} className={styles['headerCell']}>
                {id === SELECT_COLUMN_ID ? null : (
                  <span className={skeletonBar()} style={HEADER_STYLE} />
                )}
              </div>
            ))}
            <EdgeFade edge="end" as="div" />
          </div>
        </div>
        <DataGridSkeleton
          rowHeight={rowHeight}
          width={0}
          columnIds={ids}
          gridTemplate={gridTemplate}
          columnSizeVars={NO_COLUMN_SIZES}
          rows={rows}
        />
      </div>
      {footer ? (
        <div className={styles['footer']}>
          <span className={skeletonBar()} style={COUNT_STYLE} />
        </div>
      ) : null}
    </div>
  )
}
