'use client'

import { useCallback } from 'react'

import { TriangleAlert } from 'lucide-react'

import { useExternalDataContext } from '#ui/form/json-form/theme/external-data-context.jsx'
import { RefreshButton } from '#ui/refresh-button'
import { Tooltip } from '#ui/tooltip'

import styles from './external-field.module.css'

interface ExternalFieldSuffixProps {
  fieldPath: string
}

export function ExternalFieldSuffix({ fieldPath }: ExternalFieldSuffixProps) {
  const externalCtx = useExternalDataContext()
  const entry = externalCtx?.getFieldEntry(fieldPath)

  const handleRefresh = useCallback(() => {
    externalCtx?.refreshField(fieldPath)
  }, [externalCtx, fieldPath])

  const isLoading = entry?.status === 'loading'
  const isError = entry?.status === 'error'
  const isStale = externalCtx?.staleFields.includes(fieldPath) ?? false

  if (!externalCtx) return null

  return (
    <div className={styles['actions']}>
      {isError && (
        <Tooltip
          trigger={
            <TriangleAlert className={styles['errorIcon']} aria-label="Error" />
          }
        >
          {entry?.error instanceof Error
            ? entry.error.message
            : 'Failed to load'}
        </Tooltip>
      )}
      <RefreshButton
        loading={isLoading}
        stale={isStale}
        onClick={handleRefresh}
      />
    </div>
  )
}
