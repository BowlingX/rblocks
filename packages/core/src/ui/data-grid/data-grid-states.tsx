'use client'

import type { ComponentProps, ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { DataGridSkeleton } from './data-grid-skeleton.js'
import { messages } from './data-grid.lang.js'
import styles from './styles.module.css'

type SkeletonShape = Omit<ComponentProps<typeof DataGridSkeleton>, 'rows'>

interface DataGridStatesProps extends SkeletonShape {
  phase: 'loading' | 'empty' | 'rows'
  isLoadingMore: boolean
  loadingState?: ReactNode
  skeletonRows?: number
  emptyState?: ReactNode
  loadingMoreState?: ReactNode
  loadingMoreSkeletonRows: number
}

/** What renders below the table: the initial skeleton, the empty state or the loading-more rows. */
export function DataGridStates({
  phase,
  isLoadingMore,
  loadingState,
  skeletonRows,
  emptyState,
  loadingMoreState,
  loadingMoreSkeletonRows,
  ...skeleton
}: DataGridStatesProps) {
  const intl = useIntl()
  if (phase === 'loading') {
    return (
      loadingState ?? <DataGridSkeleton {...skeleton} rows={skeletonRows} />
    )
  }
  if (phase === 'empty') {
    return (
      <div className={styles['empty']}>
        {emptyState ?? intl.formatMessage(messages.empty)}
      </div>
    )
  }
  if (!isLoadingMore) return null
  return (
    loadingMoreState ?? (
      <DataGridSkeleton
        {...skeleton}
        rows={loadingMoreSkeletonRows}
        continues
      />
    )
  )
}
