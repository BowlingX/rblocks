'use client'

import { useCallback, useState } from 'react'

import { cx } from 'cva'
import { Trash2 } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { truncate } from '#ui/shared/truncate.js'
import { useToast } from '#ui/toast'

import styles from '../styles.module.css'
import { messages } from './passkey-section.lang.js'
import { PasskeyWizard } from './passkey-wizard.js'

interface PasskeyItemProps {
  id: string
  name: string | null | undefined
  createdAt: Date | string
  onDelete: (id: string) => void
}

function PasskeyItem({ id, name, createdAt, onDelete }: PasskeyItemProps) {
  const intl = useIntl()
  const handleDelete = useCallback(() => onDelete(id), [id, onDelete])
  return (
    <li className={styles['item']}>
      <span className={cx(styles['itemLabel'], truncate())}>
        {name || intl.formatMessage(messages.unnamedPasskey)}
      </span>
      <span className={styles['itemMeta']}>
        {intl.formatMessage(messages.addedDate, {
          date: intl.formatDate(new Date(createdAt), { dateStyle: 'medium' }),
        })}
      </span>
      <IconButton
        variant="ghost"
        size="sm"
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
  const toast = useToast()
  const [wizardOpen, setWizardOpen] = useState(false)
  const { passkeySignInEnabled } = usePublicLoginOptions()
  const {
    data: passkeys,
    error: listError,
    refetch,
  } = authClient.useListPasskeys()

  const openWizard = useCallback(() => setWizardOpen(true), [])

  const handleDelete = useCallback(
    (id: string) => {
      const remove = async () => {
        const { error } = await authClient.passkey.deletePasskey({ id })
        if (error) {
          toast.add({
            title: intl.formatMessage(messages.removeFailed),
            type: 'error',
          })
          return
        }
        toast.add({
          title: intl.formatMessage(messages.removed),
          type: 'success',
        })
        refetch()
      }
      void remove()
    },
    [authClient, intl, refetch, toast],
  )

  return (
    <div className={styles['subsection']}>
      <h4 className={styles['subsectionTitle']}>
        <FormattedMessage defaultMessage="Passkeys" />
      </h4>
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
        <ul className={styles['itemList']}>
          {passkeys.map((passkey) => (
            <PasskeyItem
              key={passkey.id}
              id={passkey.id}
              name={passkey.name}
              createdAt={passkey.createdAt}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      ) : (
        <p className={styles['emptyText']}>
          <FormattedMessage defaultMessage="No passkeys yet. Passkeys let you sign in without a password." />
        </p>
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
    </div>
  )
}
