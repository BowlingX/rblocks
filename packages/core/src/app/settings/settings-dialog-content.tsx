'use client'

import { useIntl } from 'react-intl'

import { ChangeEmailForm } from './account/change-email-form.js'
import { ChangePasswordForm } from './account/change-password-form.js'
import { PreferencesSection } from './preferences/preferences-section.js'
import { PasskeySection } from './security/passkey-section.js'
import { TwoFactorSection } from './security/two-factor-section.js'
import { messages } from './settings-dialog-content.lang.js'
import styles from './styles.module.css'

export function SettingsDialogContent() {
  const intl = useIntl()
  return (
    <div className={styles['sections']}>
      <ChangeEmailForm />
      <ChangePasswordForm />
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
