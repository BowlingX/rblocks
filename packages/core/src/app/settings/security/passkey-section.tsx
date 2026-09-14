'use client'

import { useCallback, useState } from 'react'

import { cx } from 'cva'
import { Trash2 } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { toAuthError } from '#app/auth/auth-error-messages.js'
import { useAuthClient } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { useActionToast } from '#errors/use-action-toast.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { type ConfirmCopy, Dialog, useConfirmAction } from '#ui/dialog'
import { IconButton } from '#ui/icon-button'
import { truncate } from '#ui/shared/truncate.js'
import { Text } from '#ui/text'

import list from '../settings-item-list.module.css'
import layout from '../settings-layout.module.css'
import { messages } from './passkey-section.lang.js'
import { PasskeyWizard } from './passkey-wizard.js'
import { useSecondFactorLock } from './use-second-factor-lock.js'

interface PasskeyRef {
  id: string
  name: string | null | undefined
}

const REMOVE_COPY: ConfirmCopy = {
  title: messages.confirmRemoveTitle,
  description: messages.confirmRemoveDescription,
  action: messages.remove,
  destructive: true,
}

interface PasskeyItemProps extends PasskeyRef {
  createdAt: Date | string
  /** The site requires a factor and this passkey is the last one. */
  locked: boolean
  onDelete: (passkey: PasskeyRef) => void
}

function PasskeyItem({
  id,
  name,
  createdAt,
  locked,
  onDelete,
}: PasskeyItemProps) {
  const intl = useIntl()
  const handleDelete = useCallback(
    () => onDelete({ id, name }),
    [id, name, onDelete],
  )
  return (
    <li className={list['item']}>
      <span className={cx(list['itemLabel'], truncate())}>
        {name || intl.formatMessage(messages.unnamedPasskey)}
      </span>
      <span className={list['itemMeta']}>
        {intl.formatMessage(messages.addedDate, {
          date: intl.formatDate(new Date(createdAt), { dateStyle: 'medium' }),
        })}
      </span>
      <IconButton
        variant="ghost"
        size="sm"
        disabled={locked}
        aria-label={intl
          .formatMessage(messages.removePasskey, { name: name || '' })
          .trim()}
        onClick={handleDelete}
      >
        <Trash2 />
      </IconButton>
    </li>
  )
}

export function PasskeySection() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const [wizardOpen, setWizardOpen] = useState(false)
  const { passkeySignInEnabled } = usePublicLoginOptions()
  const { lastFactor } = useSecondFactorLock()
  const {
    data: passkeys,
    error: listError,
    refetch,
  } = authClient.useListPasskeys()

  const openWizard = useCallback(() => setWizardOpen(true), [])

  const run = useActionToast(messages.removeFailed)
  const removeConfirmed = useCallback(
    ({ id }: PasskeyRef) =>
      run(async () => {
        const { error } = await authClient.passkey.deletePasskey({ id })
        if (error) throw toAuthError(intl, error)
        refetch()
      }, intl.formatMessage(messages.removed)),
    [run, authClient, intl, refetch],
  )
  const removeConfirm = useConfirmAction(
    REMOVE_COPY,
    removeConfirmed,
    ({ name }) => ({
      name: name || intl.formatMessage(messages.unnamedPasskey),
    }),
  )

  return (
    <div className={layout['subsection']}>
      <Text variant="heading3" className={layout['subsectionTitle']}>
        <FormattedMessage defaultMessage="Passkeys" />
      </Text>
      {passkeySignInEnabled ? null : (
        <Alert variant="info">
          {intl.formatMessage(messages.signInDisabled)}
        </Alert>
      )}
      {listError ? (
        <Alert variant="destructive">
          {intl.formatMessage(messages.loadFailed)}
        </Alert>
      ) : passkeys?.length ? (
        <ul className={list['itemList']}>
          {passkeys.map((passkey) => (
            <PasskeyItem
              key={passkey.id}
              id={passkey.id}
              name={passkey.name}
              createdAt={passkey.createdAt}
              locked={lastFactor}
              onDelete={removeConfirm.request}
            />
          ))}
        </ul>
      ) : (
        <Text variant="secondary" size="sm" render={<p />}>
          <FormattedMessage defaultMessage="No passkeys yet. Passkeys let you sign in without a password." />
        </Text>
      )}
      {passkeySignInEnabled ? (
        <div>
          <Button variant="primary" size="sm" onClick={openWizard}>
            <FormattedMessage defaultMessage="Add passkey" />
          </Button>
        </div>
      ) : null}
      <PasskeyWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onAdded={refetch}
      />
      <Dialog.Confirm {...removeConfirm.dialog} />
    </div>
  )
}
