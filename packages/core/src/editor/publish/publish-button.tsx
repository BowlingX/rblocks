'use client'

import { useMemo } from 'react'

import { Send } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { type OpsSelection, usePublishFlow } from '#cms/publish'
import { PublishReferenceWarnings } from '#cms/references'
import { RestoreConflictDialog } from '#editor/restore'
import { Badge } from '#ui/badge'
import { Button, type ButtonProps } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Popover } from '#ui/popover'
import { Spinner } from '#ui/spinner'

import { messages } from './publish-button.lang.js'
import styles from './publish-button.module.css'
import { PublishForm } from './publish-form.js'
import { usePublishPopover } from './use-publish-popover.js'
import { useRestoreDeleteOp } from './use-restore-delete-op.js'

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }

const renderReferenceWarnings = (
  publishId: string,
  selection: OpsSelection,
) => <PublishReferenceWarnings publishId={publishId} selection={selection} />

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
    pagination,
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

  const { onRestoreDelete, confirmDialog, conflictDialog } =
    useRestoreDeleteOp()

  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': intl.formatMessage(messages.publishChanges),
    }),
    [intl],
  )

  const pendingCount = draft?.pendingCount ?? 0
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
        pagination={pagination}
        loading={loading}
        submitting={submitting}
        error={error}
        latestFailed={latestFailed}
        onSubmitNow={submitNow}
        onClose={close}
        onRestoreDelete={onRestoreDelete}
        readOnly={readOnly}
        renderWarnings={renderReferenceWarnings}
      />
      <Dialog.Confirm {...confirmDialog} />
      <RestoreConflictDialog {...conflictDialog} />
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
