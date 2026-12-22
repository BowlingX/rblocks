'use client'

import { useCallback, useState } from 'react'

import { useControlled } from '@base-ui/utils/useControlled'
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

interface AdminDialogContentProps {
  /** The open tab, for a host that controls it. */
  tab?: string
  onTabChange?: (tab: string) => void
}

function useAdminTabs({ tab: shownTab, onTabChange }: AdminDialogContentProps) {
  const { can } = useCurrentUserPermissions()
  const [tab, setTab] = useControlled({
    controlled: shownTab,
    default: 'users',
    name: 'AdminDialogContent',
    state: 'tab',
  })
  const [auditPreset, setAuditPreset] = useState<AuditActorPreset | null>(null)
  const openTab = useCallback(
    (value: string, preset: AuditActorPreset | null) => {
      setTab(value)
      setAuditPreset(preset)
      onTabChange?.(value)
    },
    [setTab, onTabChange],
  )
  const changeTab = useCallback(
    (value: string) => openTab(value, null),
    [openTab],
  )
  const showClientActivity = useCallback(
    (client: OauthClientRowFragment) =>
      openTab(AUDIT_TAB, clientActivity(client)),
    [openTab],
  )
  const showUserActivity = useCallback(
    (user: ManagedUserRowFragment) => openTab(AUDIT_TAB, userActivity(user)),
    [openTab],
  )
  const canAudit = can('audit_read')
  return {
    tab,
    changeTab,
    canAudit,
    auditPreset,
    showUserActivity: canAudit ? showUserActivity : undefined,
    showClientActivity: canAudit ? showClientActivity : undefined,
  }
}

export function AdminDialogContent(props: AdminDialogContentProps) {
  const intl = useIntl()
  const tabs = useAdminTabs(props)
  return (
    <Tabs.Root
      orientation="vertical"
      value={tabs.tab}
      onValueChange={tabs.changeTab}
    >
      <Tabs.Item
        value="users"
        label={intl.formatMessage(messages.tabUsers)}
        icon={<Users />}
        fill
      >
        <UsersSection onShowActivity={tabs.showUserActivity} />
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
        <ClientsSection onShowActivity={tabs.showClientActivity} />
      </Tabs.Item>
      <Tabs.Item
        value="login"
        label={intl.formatMessage(messages.tabLogin)}
        icon={<LogIn />}
      >
        <LoginSettingsSection />
      </Tabs.Item>
      {tabs.canAudit ? (
        <Tabs.Item
          value={AUDIT_TAB}
          label={intl.formatMessage(messages.tabAudit)}
          icon={<ScrollText />}
          fill
        >
          <AuditSection preset={tabs.auditPreset} />
        </Tabs.Item>
      ) : null}
    </Tabs.Root>
  )
}
