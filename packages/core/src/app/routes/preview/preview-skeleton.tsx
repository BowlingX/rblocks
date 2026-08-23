'use client'

import { useIntl } from 'react-intl'

import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export function PreviewSkeleton() {
  const intl = useIntl()
  return (
    <div className={styles['skeleton']}>
      <div className={styles['skeletonFrame']} aria-hidden />
      <VisuallyHidden render={<output />}>
        {intl.formatMessage(messages.loading)}
      </VisuallyHidden>
    </div>
  )
}
