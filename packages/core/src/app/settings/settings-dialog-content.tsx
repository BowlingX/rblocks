'use client'

import { useCallback, useState } from 'react'

import { cx } from 'cva'
import {
  CircleUser,
  MonitorSmartphone,
  Palette,
  Settings2,
  ShieldCheck,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import { useListPasskeys } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { Tabs } from '#ui/layout/tabs'

import { AccountSection } from './account-section.js'
import { AppearanceSection } from './appearance/appearance-section.js'
import { PreferencesSection } from './preferences/preferences-section.js'
import { PasskeySection } from './security/passkey-section.js'
import { SecondFactorNotice } from './security/second-factor-notice.js'
import { TwoFactorSection } from './security/two-factor-section.js'
import { SessionsSection } from './sessions/sessions-section.js'
import { messages } from './settings-dialog-content.lang.js'
import layout from './settings-layout.module.css'

const SECURITY_TAB = 'security'

export function SettingsDialogContent() {
  const intl = useIntl()
  const { ready, passwordSignInEnabled, passkeySignInEnabled, providers } =
    usePublicLoginOptions()
  const { data: passkeys } = useListPasskeys()
  const [tab, setTab] = useState('account')
  const goToSecurity = useCallback(() => setTab(SECURITY_TAB), [])
  if (!ready) return null
  return (
    <Tabs.Root orientation="vertical" value={tab} onValueChange={setTab}>
      <Tabs.Item
        value="account"
        label={intl.formatMessage(messages.account)}
        icon={<CircleUser />}
      >
        <AccountSection
          passwordSignInEnabled={passwordSignInEnabled}
          passkeySignInEnabled={passkeySignInEnabled}
          passkeyCount={passkeys?.length ?? null}
          providers={providers}
          onGoToSecurity={goToSecurity}
        />
      </Tabs.Item>
      <Tabs.Item
        value={SECURITY_TAB}
        label={intl.formatMessage(messages.security)}
        icon={<ShieldCheck />}
      >
        <SecondFactorNotice />
        <div className={cx(layout['tabContent'], layout['sections'])}>
          <PasskeySection />
          <TwoFactorSection />
        </div>
      </Tabs.Item>
      <Tabs.Item
        value="preferences"
        label={intl.formatMessage(messages.preferences)}
        icon={<Settings2 />}
      >
        <div className={layout['tabContent']}>
          <PreferencesSection />
        </div>
      </Tabs.Item>
      <Tabs.Item
        value="sessions"
        label={intl.formatMessage(messages.sessions)}
        icon={<MonitorSmartphone />}
      >
        <SessionsSection />
      </Tabs.Item>
      <Tabs.Item
        value="appearance"
        label={intl.formatMessage(messages.appearance)}
        icon={<Palette />}
      >
        <div className={layout['tabContent']}>
          <AppearanceSection />
        </div>
      </Tabs.Item>
    </Tabs.Root>
  )
}
