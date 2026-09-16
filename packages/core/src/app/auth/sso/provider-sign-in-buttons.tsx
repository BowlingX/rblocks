'use client'

import { type ReactNode, useCallback } from 'react'

import { cx } from 'cva'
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
  onSignIn: (providerId: string) => void
}

/** One "Continue with …" button per enabled identity provider. */
export function ProviderSignInButtons({
  providers,
  disabled = false,
  onSignIn,
}: ProviderSignInButtonsProps) {
  return (
    <div className={styles['providerList']}>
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

export interface ProviderSignInProps {
  /** Enabled identity providers, rendered as "Continue with …" buttons */
  providers?: readonly PublicProvider[]
  onProviderSignIn?: (providerId: string) => void
}

export interface ProviderSignInSectionProps extends ProviderSignInProps {
  submitting: boolean
  /** Separates the actions from a form above them */
  labelled?: boolean
  /** Further sign-in actions listed above the providers, e.g. setting up a passkey */
  children?: ReactNode
}

/** Sign-in actions inside an auth card; renders nothing without providers or other actions. */
export function ProviderSignIn({
  providers,
  onProviderSignIn,
  submitting,
  labelled = false,
  children,
}: ProviderSignInSectionProps) {
  const intl = useIntl()
  const providerButtons =
    onProviderSignIn && providers?.length ? (
      <ProviderSignInButtons
        providers={providers}
        disabled={submitting}
        onSignIn={onProviderSignIn}
      />
    ) : null
  if (!providerButtons && !children) return null
  return (
    <div
      className={cx(styles['providerList'], labelled && styles['providers'])}
    >
      {labelled ? (
        <Text
          variant="secondary"
          size="sm"
          className={styles['providersLabel']}
        >
          {intl.formatMessage(messages.or)}
        </Text>
      ) : null}
      {children}
      {providerButtons}
    </div>
  )
}
