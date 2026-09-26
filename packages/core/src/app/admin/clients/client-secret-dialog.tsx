'use client'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { CopyField } from '#ui/copy-button'
import { Dialog, type DialogSubject } from '#ui/dialog'

import { messages } from './clients.lang.js'

export interface IssuedSecret {
  clientId: string
  name: string
  /** Null for public (PKCE) and private key JWT clients. */
  clientSecret: string | null
  signsWithKey?: boolean
}

/** Shows a freshly issued secret exactly once; it lives in component state only. */
export function ClientSecretDialog({
  dialog,
}: {
  dialog: DialogSubject<IssuedSecret>
}) {
  const intl = useIntl()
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
        {secret?.clientSecret ? (
          <Dialog.Banner variant="warning">
            {intl.formatMessage(messages.secretWarning)}
          </Dialog.Banner>
        ) : (
          <Dialog.Banner variant="info">
            {intl.formatMessage(
              secret?.signsWithKey ? messages.keyClient : messages.publicClient,
            )}
          </Dialog.Banner>
        )}
        <Dialog.Body gap="md">
          <CopyField
            label={intl.formatMessage(messages.clientIdField)}
            value={secret?.clientId ?? ''}
          />
          {secret?.clientSecret && (
            <CopyField
              label={intl.formatMessage(messages.clientSecretField)}
              value={secret.clientSecret}
            />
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
