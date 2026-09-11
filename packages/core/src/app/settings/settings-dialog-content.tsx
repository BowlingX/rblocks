'use client'

import { useIntl } from 'react-intl'

import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { Alert } from '#ui/alert'

import { ChangeEmailForm } from './account/change-email-form.js'
import { ChangePasswordForm } from './account/change-password-form.js'
import { LinkedAccountsSection } from './account/linked-accounts-section.js'
import { messages as linkedMessages } from './account/linked-accounts.lang.js'
import { PreferencesSection } from './preferences/preferences-section.js'
import { PasskeySection } from './security/passkey-section.js'
import { TwoFactorSection } from './security/two-factor-section.js'
import { messages } from './settings-dialog-content.lang.js'
import styles from './styles.module.css'

export function SettingsDialogContent() {
  const intl = useIntl()
  const { ready, passwordSignInEnabled, providers } = usePublicLoginOptions()
  if (!ready) return null
  return (
    <div className={styles['sections']}>
      {passwordSignInEnabled ? (
        <>
          <ChangeEmailForm />
          <ChangePasswordForm />
        </>
      ) : (
        <Alert variant="info">
          {intl.formatMessage(linkedMessages.passwordSignInOff)}
        </Alert>
      )}
      {providers.length > 0 ? (
        <section
          className={styles['section']}
          aria-label={intl.formatMessage(linkedMessages.title)}
        >
          <h3 className={styles['sectionTitle']}>
            {intl.formatMessage(linkedMessages.title)}
          </h3>
          <LinkedAccountsSection
            providers={providers}
            passwordSignInEnabled={passwordSignInEnabled}
          />
        </section>
      ) : null}
      <section
        className={styles['section']}
        aria-label={intl.formatMessage(messages.preferences)}
      >
        <h3 className={styles['sectionTitle']}>
          {intl.formatMessage(messages.preferences)}
        </h3>
        <PreferencesSection />
      </section>
      <section
        className={styles['section']}
        aria-label={intl.formatMessage(messages.security)}
      >
        <h3 className={styles['sectionTitle']}>
          {intl.formatMessage(messages.security)}
        </h3>
        <PasskeySection />
        <TwoFactorSection />
      </section>
    </div>
  )
}
