'use client'

import { type CSSProperties, useMemo } from 'react'

import { cx } from 'cva'

import type { HeaderGroup, RowData } from './table-features.js'

import { DataGridHeaderCell } from './data-grid-header-cell.js'
import { EdgeFade } from './edge-fade.js'
import styles from './styles.module.css'

interface DataGridHeaderProps<TData extends RowData> {
  headerGroups: Array<HeaderGroup<TData>>
  gridTemplate: string
  sticky: boolean
  enableColumnResizing: boolean
}

export function DataGridHeader<TData extends RowData>({
  headerGroups,
  gridTemplate,
  sticky,
  enableColumnResizing,
}: DataGridHeaderProps<TData>) {
  const rowStyle = useMemo<CSSProperties>(
    () => ({ gridTemplateColumns: gridTemplate }),
    [gridTemplate],
  )
  return (
    <thead className={cx(styles['header'], sticky && styles['headerSticky'])}>
      {headerGroups.map((headerGroup) => (
        <tr
          key={headerGroup.id}
          className={styles['headerRow']}
          style={rowStyle}
        >
          <EdgeFade edge="start" />
          {headerGroup.headers.map((header) => (
            <DataGridHeaderCell
              key={header.id}
              header={header}
              enableColumnResizing={enableColumnResizing}
            />
          ))}
          <EdgeFade edge="end" />
        </tr>
      ))}
    </thead>
  )
}
