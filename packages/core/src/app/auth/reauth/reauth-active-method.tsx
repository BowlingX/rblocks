'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { Button } from '#ui/button'

import type { ReauthMethod } from './available-reauth-methods.js'
import type { useReauthProof } from './use-reauth-proof.js'

import { reauthMethodKey } from './available-reauth-methods.js'
import { ReauthActionStep } from './reauth-action-step.js'
import { messages as dialogMessages } from './reauth-dialog.lang.js'
import { messages } from './reauth-methods.lang.js'

interface ReauthActiveMethodProps {
  methods: readonly ReauthMethod[]
  /** Key of the method the user picked; the first one stands in until they do */
  selected: string | null
  proof: ReturnType<typeof useReauthProof>
  onSecondary: () => void
  onConfirmed: () => void
  onCancel: () => void
}

/** Renders the proof the user is currently offering. */
export function ReauthActiveMethod({
  methods,
  selected,
  proof,
  onSecondary,
  onConfirmed,
  onCancel,
}: ReauthActiveMethodProps) {
  const intl = useIntl()
  const method =
    methods.find((candidate) => reauthMethodKey(candidate) === selected) ??
    methods[0]!
  const providerId = method.kind === 'provider' ? method.providerId : null
  const { runProvider } = proof
  const runWithProvider = useCallback(() => {
    if (providerId) runProvider(providerId)
  }, [providerId, runProvider])
  const secondaryLabel =
    methods.length > 1 ? intl.formatMessage(messages.chooseAnother) : undefined

  if (method.kind === 'password') {
    return (
      <PasswordConfirmForm
        title={intl.formatMessage(dialogMessages.passwordTitle)}
        notice={intl.formatMessage(dialogMessages.notice)}
        label={intl.formatMessage(dialogMessages.confirm)}
        submittingLabel={intl.formatMessage(dialogMessages.confirming)}
        leading={
          secondaryLabel ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onSecondary}
            >
              {secondaryLabel}
            </Button>
          ) : undefined
        }
        onCancel={onCancel}
        action={proof.confirmPassword}
        onSuccess={onConfirmed}
      />
    )
  }

  if (method.kind === 'passkey') {
    return (
      <ReauthActionStep
        title={intl.formatMessage(messages.passkeyTitle)}
        description={intl.formatMessage(messages.passkeyDescription)}
        actionLabel={intl.formatMessage(messages.passkeyOption)}
        runningLabel={intl.formatMessage(messages.passkeyRunning)}
        running={proof.running}
        error={proof.error}
        secondaryLabel={secondaryLabel}
        onSecondary={onSecondary}
        onRun={proof.runPasskey}
        onCancel={onCancel}
      />
    )
  }

  const name = method.displayName
  return (
    <ReauthActionStep
      title={intl.formatMessage(messages.providerTitle, { name })}
      description={intl.formatMessage(messages.providerDescription, { name })}
      actionLabel={intl.formatMessage(messages.providerOption, { name })}
      runningLabel={intl.formatMessage(messages.providerRunning, { name })}
      running={proof.running}
      error={proof.error}
      secondaryLabel={secondaryLabel}
      onSecondary={onSecondary}
      onRun={runWithProvider}
      onCancel={onCancel}
    />
  )
}
