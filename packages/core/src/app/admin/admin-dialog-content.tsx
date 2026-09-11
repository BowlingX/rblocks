'use client'

import { AppWindow, KeyRound, LogIn, Users } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Tabs } from '#ui/layout/tabs'

import { messages } from './admin-dialog.lang.js'
import { ClientsSection } from './clients/clients-section.js'
import { LoginSettingsSection } from './login-settings/login-settings-section.js'
import { ProvidersSection } from './providers/providers-section.js'
import { UsersSection } from './users/users-section.js'

export function AdminDialogContent() {
  const intl = useIntl()
  return (
    <Tabs.Root orientation="vertical" defaultValue="users" insetDivider>
      <Tabs.Item
        value="users"
        label={intl.formatMessage(messages.tabUsers)}
        icon={<Users />}
      >
        <UsersSection />
      </Tabs.Item>
      <Tabs.Item
        value="providers"
        label={intl.formatMessage(messages.tabProviders)}
        icon={<KeyRound />}
      >
        <ProvidersSection />
      </Tabs.Item>
      <Tabs.Item
        value="clients"
        label={intl.formatMessage(messages.tabClients)}
        icon={<AppWindow />}
      >
        <ClientsSection />
      </Tabs.Item>
      <Tabs.Item
        value="login"
        label={intl.formatMessage(messages.tabLogin)}
        icon={<LogIn />}
      >
        <LoginSettingsSection />
      </Tabs.Item>
    </Tabs.Root>
  )
}
