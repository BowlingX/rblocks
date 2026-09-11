'use client'

import { useCallback } from 'react'

import { FormattedMessage, type IntlShape, useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'

import {
  type ReauthMethod,
  reauthMethodKey,
} from './available-reauth-methods.js'
import { messages } from './reauth-methods.lang.js'
import styles from './styles.module.css'

function methodLabel(intl: IntlShape, method: ReauthMethod) {
  if (method.kind === 'password') {
    return intl.formatMessage(messages.passwordOption)
  }
  if (method.kind === 'passkey') {
    return intl.formatMessage(messages.passkeyOption)
  }
  return intl.formatMessage(messages.providerOption, {
    name: method.displayName,
  })
}

interface MethodButtonProps {
  method: ReauthMethod
  onPick: (key: string) => void
}

function MethodButton({ method, onPick }: MethodButtonProps) {
  const intl = useIntl()
  const key = reauthMethodKey(method)
  const handleClick = useCallback(() => onPick(key), [key, onPick])
  return (
    <Button type="button" variant="secondary" onClick={handleClick}>
      {methodLabel(intl, method)}
    </Button>
  )
}

interface ReauthMethodPickerProps {
  methods: readonly ReauthMethod[]
  onPick: (key: string) => void
  onCancel: () => void
}

/** Lets the user swap to another way of confirming when their account has several. */
export function ReauthMethodPicker({
  methods,
  onPick,
  onCancel,
}: ReauthMethodPickerProps) {
  const intl = useIntl()
  return (
    <>
      <Dialog.Header title={intl.formatMessage(messages.chooseTitle)} />
      <Dialog.Body>
        <div className={styles['choices']}>
          {methods.map((method) => (
            <MethodButton
              key={reauthMethodKey(method)}
              method={method}
              onPick={onPick}
            />
          ))}
        </div>
      </Dialog.Body>
      <Dialog.Footer>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
      </Dialog.Footer>
    </>
  )
}
