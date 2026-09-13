'use client'

import { cx } from 'cva'
import { FormattedMessage } from 'react-intl'
import { useRouteError } from 'react-router'

import { Button } from '#ui/button'
import { EmptyState } from '#ui/empty-state'
import { ErrorDetails } from '#ui/error-details'

import { messages } from './route-error-boundary.lang.js'
import styles from './route-error-boundary.module.css'

const reloadPage = () => window.location.reload()

/** Route fallback for render errors; navigating elsewhere or reloading recovers. */
export function RouteErrorBoundary({
  fullscreen = false,
}: {
  /** Covers the whole page, for the top-level route where nothing else paints a background. */
  fullscreen?: boolean
}) {
  const error = useRouteError()
  return (
    <div className={cx(styles['root'], fullscreen && styles['fullscreen'])}>
      <EmptyState
        title={<FormattedMessage {...messages.title} />}
        description={<FormattedMessage {...messages.description} />}
        action={
          <Button onClick={reloadPage}>
            <FormattedMessage {...messages.reload} />
          </Button>
        }
      />
      <div className={styles['details']}>
        <ErrorDetails error={error} />
      </div>
    </div>
  )
}

export const RootErrorBoundary = () => <RouteErrorBoundary fullscreen />
