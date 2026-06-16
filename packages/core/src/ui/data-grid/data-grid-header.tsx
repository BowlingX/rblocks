'use client'

import { type CSSProperties, useMemo } from 'react'

import type { HeaderGroup } from '@tanstack/react-table'

import { cx } from 'cva'

import { DataGridHeaderCell } from './data-grid-header-cell.js'
import styles from './styles.module.css'

interface DataGridHeaderProps<TData> {
  headerGroups: Array<HeaderGroup<TData>>
  gridTemplate: string
  sticky: boolean
  enableColumnResizing: boolean
}

export function DataGridHeader<TData>({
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
          {headerGroup.headers.map((header) => (
            <DataGridHeaderCell
              key={header.id}
              header={header}
              enableColumnResizing={enableColumnResizing}
            />
          ))}
        </tr>
      ))}
    </thead>
  )
}
