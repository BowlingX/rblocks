'use client'

import { useIntl } from 'react-intl'

import { Panel } from '#ui/panel'
import { skeletonBar } from '#ui/shared/skeleton.js'

import { messages } from './form-pane.lang.js'
import styles from './styles.module.css'

const LABEL_STYLES = ['45%', '70%', '55%', '60%'].map((width) => ({ width }))

export interface SkeletonProps {
  /** Number of label and control rows to render. */
  rows?: number
}

/** Placeholder for a titled form panel while the data its fields depend on loads. */
export function Skeleton({ rows = 4 }: SkeletonProps) {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['skeleton']}
    >
      <Panel.Root>
        <Panel.Header
          title={
            <span className={skeletonBar({ className: styles['title'] })} />
          }
        />
        <Panel.Body gap="sm">
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className={styles['skeletonRow']}>
              <span
                className={skeletonBar()}
                style={LABEL_STYLES[index % LABEL_STYLES.length]}
              />
              <span
                className={skeletonBar({
                  className: styles['skeletonControl'],
                })}
              />
            </div>
          ))}
        </Panel.Body>
      </Panel.Root>
    </output>
  )
}
