'use client'

import { useId } from 'react'

import { useIntl } from 'react-intl'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { CopyField } from '#ui/copy-button'
import { Dialog, type DialogSubject } from '#ui/dialog'
import { Field } from '#ui/form/field'

import { messages } from './clients.lang.js'

export interface IssuedSecret {
  clientId: string
  name: string
  /** Null for a public client, which authenticates with PKCE alone. */
  clientSecret: string | null
}

/** Shows a freshly issued secret exactly once; it lives in component state only. */
export function ClientSecretDialog({
  dialog,
}: {
  dialog: DialogSubject<IssuedSecret>
}) {
  const intl = useIntl()
  const ids = { clientId: useId(), secret: useId() }
  const { subject: secret, open, close, onOpenChangeComplete } = dialog
  return (
    <Dialog.Root
      open={open}
      onOpenChange={dialog.onOpenChange}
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
          {secret?.clientSecret ? (
            <Field
              label={intl.formatMessage(messages.clientSecretField)}
              controlId={ids.secret}
            >
              <CopyField id={ids.secret} value={secret.clientSecret} />
            </Field>
          ) : (
            <Alert variant="info">
              {intl.formatMessage(messages.publicClient)}
            </Alert>
          )}
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant="primary" onClick={close}>
            {intl.formatMessage(messages.done)}
          </Button>
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  )
}
