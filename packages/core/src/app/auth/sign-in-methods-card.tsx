'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { Alert } from '#ui/alert'
import { Panel } from '#ui/panel'

import {
  ProviderSignIn,
  type ProviderSignInSectionProps,
} from './sso/provider-sign-in-buttons.js'
import { messages } from './sso/sso.lang.js'
import styles from './styles.module.css'

interface SignInMethodsCardProps extends ProviderSignInSectionProps {
  title: string
  footer?: ReactNode
}

/** An auth card without a password form: sign-in actions and providers, or a notice that none are available. */
export function SignInMethodsCard({
  title,
  footer,
  children,
  ...section
}: SignInMethodsCardProps) {
  const intl = useIntl()
  const noMethods = !section.providers?.length && !children && !footer
  return (
    <Panel.Root className={styles['card']}>
      <Panel.Header title={title} />
      <Panel.Body className={styles['fields']}>
        <ProviderSignIn {...section}>{children}</ProviderSignIn>
        {noMethods ? (
          <Alert variant="info">
            {intl.formatMessage(messages.noSignInMethods)}
          </Alert>
        ) : null}
      </Panel.Body>
      {footer ? <Panel.Footer>{footer}</Panel.Footer> : null}
    </Panel.Root>
  )
}
