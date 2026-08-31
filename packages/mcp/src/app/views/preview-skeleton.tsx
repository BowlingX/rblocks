'use client'

import { useIntl } from 'react-intl'

import { messages } from '../app.lang.js'
import { useReportStateSize } from './use-inline-canvas.js'
import styles from './views.module.css'

export function PreviewSkeleton() {
  const intl = useIntl()
  const ref = useReportStateSize()
  return (
    <output
      ref={ref}
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['skeleton']}
    >
      <span className={styles['skeletonBar']} />
      <span className={styles['skeletonBar']} />
      <span className={styles['skeletonBar']} />
      <span className={styles['skeletonBar']} />
    </output>
  )
}
