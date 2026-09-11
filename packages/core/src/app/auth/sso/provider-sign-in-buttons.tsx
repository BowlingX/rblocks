'use client'

import { type ReactNode, useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Text } from '#ui/text'

import type { PublicProvider } from './use-public-login-options.js'

import { messages } from './sso.lang.js'
import styles from './styles.module.css'

interface ProviderButtonProps {
  provider: PublicProvider
  disabled: boolean
  onSignIn: (providerId: string) => void
}

function ProviderButton({ provider, disabled, onSignIn }: ProviderButtonProps) {
  const intl = useIntl()
  const handleClick = useCallback(
    () => onSignIn(provider.providerId),
    [onSignIn, provider.providerId],
  )
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={disabled}
      onClick={handleClick}
    >
      {intl.formatMessage(messages.continueWith, {
        name: provider.displayName,
      })}
    </Button>
  )
}

export interface ProviderSignInButtonsProps {
  providers: readonly PublicProvider[]
  disabled?: boolean
  /** Short line above the buttons, e.g. "or continue with" */
  label?: ReactNode
  onSignIn: (providerId: string) => void
}

/** One "Continue with …" button per enabled identity provider. */
export function ProviderSignInButtons({
  providers,
  disabled = false,
  label,
  onSignIn,
}: ProviderSignInButtonsProps) {
  return (
    <div className={styles['providerList']}>
      {label ? (
        <Text
          variant="secondary"
          size="sm"
          className={styles['providersLabel']}
        >
          {label}
        </Text>
      ) : null}
      {providers.map((provider) => (
        <ProviderButton
          key={provider.providerId}
          provider={provider}
          disabled={disabled}
          onSignIn={onSignIn}
        />
      ))}
    </div>
  )
}
