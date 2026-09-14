'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import authStyles from '#app/auth/styles.module.css'
import {
  hasCredentialAccount,
  useLinkedAccounts,
} from '#app/auth/use-linked-accounts.js'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'
import { PasskeyWizard } from '#app/settings/security/passkey-wizard.jsx'
import { TwoFactorWizard } from '#app/settings/security/two-factor-wizard.jsx'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import { messages } from './second-factor-setup-screen.lang.js'
import styles from './second-factor-setup-screen.module.css'

type Wizard = 'totp' | 'passkey' | null

/** Blocks the editor until an account subject to enforcement has enrolled a factor. */
export function SecondFactorSetupScreen() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const { refetch } = useSession()
  const { ready, passkeySignInEnabled } = usePublicLoginOptions()
  const { accounts } = useLinkedAccounts()
  const [wizard, setWizard] = useState<Wizard>(null)

  const openTotp = useCallback(() => setWizard('totp'), [])
  const openPasskey = useCallback(() => setWizard('passkey'), [])
  const closeWizard = useCallback((open: boolean) => {
    if (!open) setWizard(null)
  }, [])
  const enrolled = useCallback(() => refetch(), [refetch])
  const signOut = useCallback(() => authClient.signOut(), [authClient])

  return (
    <AnonymousLayout>
      <Panel.Root className={authStyles['card']}>
        <Panel.Header title={intl.formatMessage(messages.title)} />
        <Panel.Body className={authStyles['fields']}>
          <Text>{intl.formatMessage(messages.intro)}</Text>
          <div className={styles['choices']}>
            <Button variant="primary" onClick={openTotp}>
              {intl.formatMessage(messages.authenticatorApp)}
            </Button>
            {ready && passkeySignInEnabled ? (
              <Button onClick={openPasskey}>
                {intl.formatMessage(messages.passkey)}
              </Button>
            ) : null}
          </div>
        </Panel.Body>
        <Panel.Footer>
          <Button variant="ghost" onClick={signOut}>
            {intl.formatMessage(messages.signOut)}
          </Button>
        </Panel.Footer>
      </Panel.Root>
      <TwoFactorWizard
        open={wizard === 'totp'}
        onOpenChange={closeWizard}
        withPassword={accounts === null ? null : hasCredentialAccount(accounts)}
        onEnabled={enrolled}
      />
      <PasskeyWizard
        open={wizard === 'passkey'}
        onOpenChange={closeWizard}
        onAdded={enrolled}
      />
    </AnonymousLayout>
  )
}
