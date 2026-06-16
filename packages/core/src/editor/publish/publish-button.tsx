'use client'

import { useCallback, useMemo, useState } from 'react'

import { Send } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { usePublishFlow } from '#cms/publish'
import { Button } from '#ui/button'
import { Popover } from '#ui/popover'
import { Spinner } from '#ui/spinner'

import { messages } from './publish-button.lang.js'
import styles from './publish-button.module.css'
import { PublishForm } from './publish-form.js'

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }

interface PublishButtonProps {
  /** Disable the trigger (e.g. when the user lacks publish permission) */
  disabled?: boolean
}

export function PublishButton({ disabled }: PublishButtonProps) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)

  const {
    draft,
    loading,
    submitting,
    inFlight,
    latestFailed,
    error,
    submitNow,
  } = usePublishFlow()

  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': intl.formatMessage(messages.publishChanges),
    }),
    [intl],
  )

  const close = useCallback(() => setOpen(false), [])
  const pendingCount =
    draft?.ops.filter((op) => op.status === 'pending').length ?? 0

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      renderTrigger={
        <Button
          variant="primary"
          size="sm"
          startIcon={inFlight ? <Spinner size="sm" /> : <Send size={14} />}
          disabled={disabled || inFlight}
        />
      }
      triggerContent={
        <>
          <FormattedMessage defaultMessage="Publish" />
          {pendingCount > 0 ? (
            <span className={styles['badge']}>{pendingCount}</span>
          ) : null}
        </>
      }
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
      />
    </Popover>
  )
}
