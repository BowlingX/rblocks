'use client'

import { useCallback, useMemo } from 'react'

import { TriangleAlert } from 'lucide-react'
import { useIntl } from 'react-intl'

import { ErrorDetails } from '#ui/error-details'
import { useExternalDataContext } from '#ui/form/json-form/theme/external-data-context.js'
import { Popover, PopoverDescription, PopoverTitle } from '#ui/popover'
import { RefreshButton } from '#ui/refresh-button'
import { failureMessage } from '#utils/failure-message.js'

import { messages } from './external-field-status.lang.js'
import styles from './external-field.module.css'

const errorPopupProps = { className: styles['errorPopup'] }

function ExternalFieldError({ error }: { error: unknown }) {
  const label = useIntl().formatMessage(messages.loadFailed)
  const triggerProps = useMemo(
    () => ({ className: styles['errorTrigger'], 'aria-label': label }),
    [label],
  )
  return (
    <Popover
      triggerProps={triggerProps}
      trigger={<TriangleAlert className={styles['errorIcon']} />}
      popupProps={errorPopupProps}
    >
      <div className={styles['errorSummary']}>
        <PopoverTitle>{label}</PopoverTitle>
        <PopoverDescription>{failureMessage(error)}</PopoverDescription>
      </div>
      <ErrorDetails error={error} />
    </Popover>
  )
}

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

  return (
    <div className={styles['actions']}>
      {isError && <ExternalFieldError error={entry?.error} />}
      <RefreshButton
        disabled={!externalCtx}
        loading={isLoading}
        stale={isStale}
        onClick={handleRefresh}
      />
    </div>
  )
}
