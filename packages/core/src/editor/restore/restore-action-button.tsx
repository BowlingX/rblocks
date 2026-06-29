'use client'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'

import { messages } from './restore-action-button.lang.js'

interface RestoreActionButtonProps {
  /** A restore for this row is in flight. */
  busy: boolean
  /** Additional disable condition (e.g. row not restorable). */
  disabled?: boolean
  onClick: () => void
}

export function RestoreActionButton({
  busy,
  disabled,
  onClick,
}: RestoreActionButtonProps) {
  const intl = useIntl()
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={busy || disabled}
      onClick={onClick}
    >
      {busy
        ? intl.formatMessage(messages.restoring)
        : intl.formatMessage(messages.restore)}
    </Button>
  )
}
