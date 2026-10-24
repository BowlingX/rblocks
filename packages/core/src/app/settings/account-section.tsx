'use client'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'
import type { AccountRow } from '#app/auth/use-linked-accounts.js'

import {
  externalAccounts,
  hasCredentialAccount,
  useLinkedAccounts,
} from '#app/auth/use-linked-accounts.js'
import { Alert } from '#ui/alert'

import { ChangeEmailForm } from './account/change-email-form.js'
import { ChangePasswordForm } from './account/change-password-form.js'
import {
  LinkedAccountsSection,
  type LinkedAccountsSectionProps,
} from './account/linked-accounts-section.js'
import { messages as linkedMessages } from './account/linked-accounts.lang.js'
import { SetPasswordForm } from './account/set-password-form.js'
import { ProfileSection } from './profile/profile-section.js'
import { messages as profileMessages } from './profile/profile.lang.js'
import { SecurityReminder } from './security-reminder.js'
import { SettingsGroup } from './settings-group.js'
import layout from './settings-layout.module.css'

interface AccountSectionProps {
  passwordSignInEnabled: boolean
  passkeySignInEnabled: boolean
  /** Null when the passkey list failed to load */
  passkeyCount: number | null
  providers: readonly PublicProvider[]
  onGoToSecurity: () => void
}

function PasswordForm({
  accounts,
}: {
  accounts: readonly AccountRow[] | null
}) {
  if (accounts === null) return null
  return hasCredentialAccount(accounts) ? (
    <ChangePasswordForm />
  ) : (
    <SetPasswordForm />
  )
}

interface LinkedAccountsGroupProps extends Omit<
  LinkedAccountsSectionProps,
  'passkeySignIn'
> {
  passkeySignInEnabled: boolean
  passkeyCount: number | null
}

function LinkedAccountsGroup({
  passkeySignInEnabled,
  passkeyCount,
  ...section
}: LinkedAccountsGroupProps) {
  const intl = useIntl()
  if (section.providers.length === 0) return null
  return (
    <SettingsGroup title={intl.formatMessage(linkedMessages.title)}>
      <LinkedAccountsSection
        {...section}
        passkeySignIn={passkeySignInEnabled && (passkeyCount ?? 0) > 0}
      />
    </SettingsGroup>
  )
}

/** Profile, email, password and the identity providers connected to the account. */
export function AccountSection({
  passwordSignInEnabled,
  passkeySignInEnabled,
  passkeyCount,
  providers,
  onGoToSecurity,
}: AccountSectionProps) {
  const intl = useIntl()
  const { accounts, failed } = useLinkedAccounts()

  return (
    <>
      {accounts === null ? null : (
        <SecurityReminder
          passkeyCount={passkeyCount}
          passkeySignInEnabled={passkeySignInEnabled}
          hasProvider={externalAccounts(accounts).length > 0}
          onGoToSecurity={onGoToSecurity}
        />
      )}
      {passwordSignInEnabled ? null : (
        <Alert variant="info" layout="banner">
          {intl.formatMessage(linkedMessages.passwordSignInOff)}
        </Alert>
      )}
      <div className={cx(layout['tabContent'], layout['sections'])}>
        <SettingsGroup title={intl.formatMessage(profileMessages.title)}>
          <ProfileSection />
        </SettingsGroup>
        {passwordSignInEnabled ? (
          <>
            <ChangeEmailForm />
            <PasswordForm accounts={accounts} />
          </>
        ) : null}
        <LinkedAccountsGroup
          providers={providers}
          passwordSignInEnabled={passwordSignInEnabled}
          passkeySignInEnabled={passkeySignInEnabled}
          passkeyCount={passkeyCount}
          accounts={accounts}
          failed={failed}
        />
      </div>
    </>
  )
}
