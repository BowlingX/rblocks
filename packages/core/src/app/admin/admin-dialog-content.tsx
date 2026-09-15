'use client'

import { AppWindow, KeyRound, LogIn, ScrollText, Users } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { Tabs } from '#ui/layout/tabs'

import { messages } from './admin-dialog.lang.js'
import { AuditSection } from './audit/audit-section.js'
import { ClientsSection } from './clients/clients-section.js'
import { LoginSettingsSection } from './login-settings/login-settings-section.js'
import { ProvidersSection } from './providers/providers-section.js'
import { UsersSection } from './users/users-section.js'

export function AdminDialogContent() {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  return (
    <Tabs.Root orientation="vertical" defaultValue="users">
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
      {can('audit_read') ? (
        <Tabs.Item
          value="audit"
          label={intl.formatMessage(messages.tabAudit)}
          icon={<ScrollText />}
        >
          <AuditSection />
        </Tabs.Item>
      ) : null}
    </Tabs.Root>
  )
}
