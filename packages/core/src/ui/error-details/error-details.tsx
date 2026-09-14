'use client'

import { FormattedMessage } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { CopyTextButton } from '#ui/copy-button'

import { errorDetailsText } from './error-details-text.js'
import { messages } from './error-details.lang.js'
import styles from './styles.module.css'

export interface ErrorDetailsProps {
  error: unknown
  /** React's component stack, as `componentDidCatch` reports it. */
  componentStack?: string | null
}

/** Collapsed stack trace of a caught error with a button that copies it, e.g. for a bug report. */
export function ErrorDetails({ error, componentStack }: ErrorDetailsProps) {
  const details = errorDetailsText(error, componentStack)
  return (
    <Collapsible
      className={styles['root']}
      defaultOpen={false}
      title={<FormattedMessage {...messages.stackTrace} />}
      suffix={
        <CopyTextButton value={details} size="sm" variant="ghost">
          <FormattedMessage {...messages.copyDetails} />
        </CopyTextButton>
      }
    >
      <pre className={styles['stack']}>{details}</pre>
    </Collapsible>
  )
}
