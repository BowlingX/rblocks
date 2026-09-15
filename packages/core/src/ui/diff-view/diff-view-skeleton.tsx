'use client'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { skeletonBar } from '#ui/shared/skeleton.js'

import { messages } from './diff-view.lang.js'
import styles from './styles.module.css'

export interface DiffViewSkeletonProps {
  /** Number of placeholder lines per column. */
  lines?: number
  layout?: 'split' | 'unified'
  className?: string
}

const WIDTHS = ['42%', '68%', '55%', '30%', '74%', '48%', '61%', '36%'].map(
  (width) => ({ width }),
)

function SkeletonColumn({ lines }: { lines: number }) {
  return (
    <span className={styles['skeletonColumn']}>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className={styles['skeletonLine']}>
          <span className={cx(skeletonBar(), styles['skeletonGutter'])} />
          <span
            className={skeletonBar()}
            style={WIDTHS[index % WIDTHS.length]}
          />
        </span>
      ))}
    </span>
  )
}

/** Code-shaped placeholder shown while the diff renderer or its highlighter loads. */
export function DiffViewSkeleton({
  lines = 6,
  layout = 'split',
  className,
}: DiffViewSkeletonProps) {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      data-layout={layout}
      className={cx(styles['skeleton'], className)}
    >
      <SkeletonColumn lines={lines} />
      {layout === 'split' ? <SkeletonColumn lines={lines} /> : null}
    </output>
  )
}
