'use client'

import { useCallback, useState } from 'react'

import { cx } from 'cva'
import {
  AppWindow,
  CircleUser,
  MonitorSmartphone,
  Palette,
  Settings2,
  ShieldCheck,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import { Tabs } from '#ui/layout/tabs'

import { AccountSection } from './account-section.js'
import { AppearanceSection } from './appearance/appearance-section.js'
import { AuthorizedAppsSection } from './apps/authorized-apps-section.js'
import { PreferencesSection } from './preferences/preferences-section.js'
import { PasskeySection } from './security/passkey-section.js'
import { SecondFactorNotice } from './security/second-factor-notice.js'
import { TwoFactorSection } from './security/two-factor-section.js'
import { SessionsSection } from './sessions/sessions-section.js'
import { messages } from './settings-dialog-content.lang.js'
import layout from './settings-layout.module.css'
import { SettingsSkeleton } from './settings-skeleton.js'
import { useAccountTabData } from './use-account-tab-data.js'

const SECURITY_TAB = 'security'

function SecuritySections() {
  return (
    <>
      <SecondFactorNotice />
      <div className={cx(layout['tabContent'], layout['sections'])}>
        <PasskeySection />
        <TwoFactorSection />
      </div>
    </>
  )
}

export function SettingsDialogContent() {
  const intl = useIntl()
  const { ready, ...account } = useAccountTabData()
  const [tab, setTab] = useState('account')
  const goToSecurity = useCallback(() => setTab(SECURITY_TAB), [])
  if (!ready) return <SettingsSkeleton />
  return (
    <Tabs.Root orientation="vertical" value={tab} onValueChange={setTab}>
      <Tabs.Item
        value="account"
        label={intl.formatMessage(messages.account)}
        icon={<CircleUser />}
      >
        <AccountSection {...account} onGoToSecurity={goToSecurity} />
      </Tabs.Item>
      <Tabs.Item
        value={SECURITY_TAB}
        label={intl.formatMessage(messages.security)}
        icon={<ShieldCheck />}
      >
        <SecuritySections />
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
        fill
      >
        <SessionsSection />
      </Tabs.Item>
      <Tabs.Item
        value="apps"
        label={intl.formatMessage(messages.apps)}
        icon={<AppWindow />}
        fill
      >
        <AuthorizedAppsSection />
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
