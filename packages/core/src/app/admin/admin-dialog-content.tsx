'use client'

import { useCallback, useState } from 'react'

import { AppWindow, KeyRound, LogIn, ScrollText, Users } from 'lucide-react'
import { useIntl } from 'react-intl'

import type {
  ManagedUserRowFragment,
  OauthClientRowFragment,
} from '#gql/graphql.js'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { Tabs } from '#ui/layout/tabs'

import type { AuditActorPreset } from './audit/use-audit-events.js'

import { messages } from './admin-dialog.lang.js'
import { AuditSection } from './audit/audit-section.js'
import { ClientsSection } from './clients/clients-section.js'
import { LoginSettingsSection } from './login-settings/login-settings-section.js'
import { ProvidersSection } from './providers/providers-section.js'
import { UsersSection } from './users/users-section.js'

const AUDIT_TAB = 'audit'

/** A machine client's service identity id is its client id. */
function clientActivity(client: OauthClientRowFragment): AuditActorPreset {
  return {
    actorUserId: client.clientId,
    actorLabel: client.name || client.clientId,
  }
}

function userActivity(user: ManagedUserRowFragment): AuditActorPreset {
  return {
    actorUserId: user.rowId,
    actorLabel: user.name || user.email || user.rowId,
  }
}

export function AdminDialogContent() {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  const [tab, setTab] = useState('users')
  const [auditPreset, setAuditPreset] = useState<AuditActorPreset | null>(null)
  const changeTab = useCallback((value: string) => {
    setTab(value)
    if (value !== AUDIT_TAB) setAuditPreset(null)
  }, [])
  const openAudit = useCallback((preset: AuditActorPreset) => {
    setAuditPreset(preset)
    setTab(AUDIT_TAB)
  }, [])
  const showClientActivity = useCallback(
    (client: OauthClientRowFragment) => openAudit(clientActivity(client)),
    [openAudit],
  )
  const showUserActivity = useCallback(
    (user: ManagedUserRowFragment) => openAudit(userActivity(user)),
    [openAudit],
  )
  const canAudit = can('audit_read')
  return (
    <Tabs.Root orientation="vertical" value={tab} onValueChange={changeTab}>
      <Tabs.Item
        value="users"
        label={intl.formatMessage(messages.tabUsers)}
        icon={<Users />}
        fill
      >
        <UsersSection
          onShowActivity={canAudit ? showUserActivity : undefined}
        />
      </Tabs.Item>
      <Tabs.Item
        value="providers"
        label={intl.formatMessage(messages.tabProviders)}
        icon={<KeyRound />}
        fill
      >
        <ProvidersSection />
      </Tabs.Item>
      <Tabs.Item
        value="clients"
        label={intl.formatMessage(messages.tabClients)}
        icon={<AppWindow />}
        fill
      >
        <ClientsSection
          onShowActivity={canAudit ? showClientActivity : undefined}
        />
      </Tabs.Item>
      <Tabs.Item
        value="login"
        label={intl.formatMessage(messages.tabLogin)}
        icon={<LogIn />}
      >
        <LoginSettingsSection />
      </Tabs.Item>
      {canAudit ? (
        <Tabs.Item
          value={AUDIT_TAB}
          label={intl.formatMessage(messages.tabAudit)}
          icon={<ScrollText />}
          fill
        >
          <AuditSection preset={auditPreset} />
        </Tabs.Item>
      ) : null}
    </Tabs.Root>
  )
}
