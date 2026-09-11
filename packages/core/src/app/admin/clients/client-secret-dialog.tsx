'use client'

import { useCallback, useId } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { CopyField } from '#ui/copy-button'
import { Dialog } from '#ui/dialog'
import { Field } from '#ui/form/field'

import { messages } from './clients.lang.js'

export interface IssuedSecret {
  clientId: string
  name: string
  clientSecret: string
}

export interface ClientSecretDialogProps {
  open: boolean
  secret: IssuedSecret | null
  onClose: () => void
  onOpenChangeComplete?: (open: boolean) => void
}

/** Shows a freshly issued secret exactly once; it lives in component state only. */
export function ClientSecretDialog({
  open,
  secret,
  onClose,
  onOpenChangeComplete,
}: ClientSecretDialogProps) {
  const intl = useIntl()
  const ids = { clientId: useId(), secret: useId() }
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) onClose()
    },
    [onClose],
  )
  return (
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <Dialog.Window size="md">
        <Dialog.Header
          title={intl.formatMessage(messages.secretTitle, {
            name: secret?.name ?? '',
          })}
        />
        <Dialog.Body gap="md">
          <Dialog.Description>
            {intl.formatMessage(messages.secretWarning)}
          </Dialog.Description>
          <Field
            label={intl.formatMessage(messages.clientIdField)}
            controlId={ids.clientId}
          >
            <CopyField id={ids.clientId} value={secret?.clientId ?? ''} />
          </Field>
          <Field
            label={intl.formatMessage(messages.clientSecretField)}
            controlId={ids.secret}
          >
            <CopyField id={ids.secret} value={secret?.clientSecret ?? ''} />
          </Field>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant="primary" onClick={onClose}>
            {intl.formatMessage(messages.done)}
          </Button>
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  )
}
