'use client'

import { useMemo } from 'react'

import { Send } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { usePublishFlow } from '#cms/publish'
import { Badge } from '#ui/badge'
import { Button, type ButtonProps } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Popover } from '#ui/popover'
import { Spinner } from '#ui/spinner'

import { messages } from './publish-button.lang.js'
import styles from './publish-button.module.css'
import { PublishForm } from './publish-form.js'
import { pendingOps } from './use-ops-selection.js'
import { usePublishPopover } from './use-publish-popover.js'
import { useRestoreDeleteOp } from './use-restore-delete-op.js'

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }

interface PublishButtonProps {
  /** Disable the trigger (e.g. when the user may not read the publish queue) */
  disabled?: boolean
  /** Show the queue read-only, without submit (viewer lacks the publish permission). */
  readOnly?: boolean
}

export function PublishButton({
  disabled,
  readOnly = false,
}: PublishButtonProps) {
  const intl = useIntl()

  const {
    draft,
    loading,
    submitting,
    inFlight,
    latestFailed,
    submittedPublishId,
    error,
    clearError,
    submitNow,
  } = usePublishFlow()

  const { open, onOpenChange, close } = usePublishPopover({
    latestFailedId: latestFailed?.rowId,
    submittedPublishId,
    clearError,
  })

  const { onRestoreDelete, restoreError, confirmDialog } = useRestoreDeleteOp()

  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': intl.formatMessage(messages.publishChanges),
    }),
    [intl],
  )

  const pendingCount = pendingOps(draft).length
  const loadingTrigger = inFlight || submitting || loading

  return (
    <Popover
      open={open}
      onOpenChange={onOpenChange}
      renderTrigger={
        <TriggerButton disabled={disabled} loading={loadingTrigger} />
      }
      triggerContent={<TriggerLabel pendingCount={pendingCount} />}
      positionerProps={POSITIONER_PROPS}
      popupProps={popupProps}
    >
      <PublishForm
        draft={draft}
        loading={loading}
        submitting={submitting}
        error={error}
        latestFailed={latestFailed}
        onSubmitNow={submitNow}
        onClose={close}
        onRestoreDelete={onRestoreDelete}
        restoreError={restoreError}
        readOnly={readOnly}
      />
      <Dialog.Confirm {...confirmDialog} />
    </Popover>
  )
}

function TriggerButton({
  disabled,
  loading,
  ...rest
}: ButtonProps & { loading: boolean }) {
  return (
    <Button
      {...rest}
      variant="primary"
      size="sm"
      startIcon={
        loading ? <Spinner size="sm" tone="current" /> : <Send size={14} />
      }
      disabled={disabled || loading}
    />
  )
}

function TriggerLabel({ pendingCount }: { pendingCount: number }) {
  return (
    <span className={styles['triggerLabel']}>
      <FormattedMessage defaultMessage="Publish" />
      {pendingCount > 0 ? (
        <Badge variant="info" shape="pill" solid>
          {pendingCount}
        </Badge>
      ) : null}
    </span>
  )
}
