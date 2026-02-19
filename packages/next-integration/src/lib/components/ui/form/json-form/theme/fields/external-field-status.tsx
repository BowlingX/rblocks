'use client'

import { Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback } from 'react'
import { IconButton } from '@/lib/components/ui/icon-button'
import { Tooltip } from '@/lib/components/ui/tooltip'
import { useExternalDataContext } from '../external-data-context'
import styles from './external-field.module.css'

interface ExternalFieldSuffixProps {
  fieldPath: string
  formData: unknown
}

export function ExternalFieldSuffix({
  fieldPath,
  formData,
}: ExternalFieldSuffixProps) {
  const externalCtx = useExternalDataContext()
  const entry = externalCtx?.getFieldEntry(fieldPath)

  const handleRefresh = useCallback(() => {
    externalCtx?.refreshField(fieldPath)
  }, [externalCtx, fieldPath])

  const isLoading = entry?.status === 'loading'
  const isError = entry?.status === 'error'
  const isStale =
    entry?.status === 'resolved' && JSON.stringify(formData) !== entry.inputKey

  if (!externalCtx) return null

  return (
    <div className={styles.actions}>
      {isLoading && <Loader2 className={styles.spinner} aria-label="Loading" />}
      {isError && (
        <Tooltip
          trigger={
            <TriangleAlert className={styles.errorIcon} aria-label="Error" />
          }
        >
          {entry?.error instanceof Error
            ? entry.error.message
            : 'Failed to load'}
        </Tooltip>
      )}
      {isStale && !isLoading && (
        <span className={styles.staleBadge}>Stale</span>
      )}
      <IconButton
        aria-label="Refresh external data"
        size="sm"
        variant="ghost"
        onClick={handleRefresh}
        disabled={isLoading}
      >
        <RefreshCw />
      </IconButton>
    </div>
  )
}
