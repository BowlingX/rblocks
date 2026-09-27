'use client'

import { FormattedMessage } from 'react-intl'

import type { PasskeyErrorMessage } from '#app/auth/passkey-error-message.js'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Text } from '#ui/text'

export interface ReauthActionStepProps {
  /** Dialog title for this way of confirming */
  title: string
  /** What happens when the action runs */
  description: string
  /** Primary button label */
  actionLabel: string
  /** Primary button label while the proof is in flight */
  runningLabel?: string
  running?: boolean
  /** Outcome of the previous attempt, shown above the dialog */
  error?: PasskeyErrorMessage | null
  /** Ghost action in the footer, e.g. switching to another method */
  secondaryLabel?: string
  onSecondary?: () => void
  onRun: () => void
  onCancel: () => void
}

/** One non-password way of confirming identity: a passkey, a provider, or the sign-in-again fallback. */
export function ReauthActionStep({
  title,
  description,
  actionLabel,
  runningLabel,
  running = false,
  error,
  secondaryLabel,
  onSecondary,
  onRun,
  onCancel,
}: ReauthActionStepProps) {
  return (
    <>
      {error ? (
        <Dialog.Above>
          <Alert variant={error.variant}>{error.message}</Alert>
        </Dialog.Above>
      ) : null}
      <Dialog.Header title={title} />
      <Dialog.Body>
        <Text variant="secondary" size="sm">
          {description}
        </Text>
      </Dialog.Body>
      <Dialog.Footer>
        {secondaryLabel && onSecondary ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={running}
            onClick={onSecondary}
          >
            {secondaryLabel}
          </Button>
        ) : null}
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={running}
          onClick={onRun}
        >
          {running ? (runningLabel ?? actionLabel) : actionLabel}
        </Button>
      </Dialog.Footer>
    </>
  )
}
