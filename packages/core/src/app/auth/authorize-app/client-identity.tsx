'use client'

import { useIntl, type IntlShape } from 'react-intl'

import { Text } from '#ui/text'

import type { RedirectTarget } from './authorize-request.js'

import { messages } from './authorize-app-screen.lang.js'
import styles from './styles.module.css'

interface ClientIdentityProps {
  /** Display name of the requesting application. */
  name: string
  /** Homepage the application registered, when it declared one. */
  uri?: string | null
  /** Signed redirect target — shown because a self-chosen name cannot be trusted to say where access goes. */
  redirect?: RedirectTarget | null
}

function formatRedirectNote(
  intl: IntlShape,
  redirect: RedirectTarget | null | undefined,
) {
  if (!redirect) return null
  switch (redirect.kind) {
    case 'loopback':
      return intl.formatMessage(messages.loopbackRedirect)
    case 'app':
      return intl.formatMessage(messages.appRedirect, {
        scheme: redirect.scheme,
      })
    case 'web':
      return intl.formatMessage(messages.redirectsTo, { host: redirect.host })
  }
}

export function ClientIdentity({ name, uri, redirect }: ClientIdentityProps) {
  const intl = useIntl()
  const redirectNote = formatRedirectNote(intl, redirect)
  return (
    <div className={styles['client']}>
      <Text variant="heading3">{name}</Text>
      {uri && (
        <Text variant="secondary" size="sm" truncate>
          {uri}
        </Text>
      )}
      {redirectNote && (
        <Text variant="secondary" size="sm">
          {redirectNote}
        </Text>
      )}
    </div>
  )
}
