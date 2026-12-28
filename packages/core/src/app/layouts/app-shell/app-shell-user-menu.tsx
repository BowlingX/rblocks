'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { SettingsDialog } from '#app/settings'
import { Avatar } from '#ui/avatar'
import { Menu } from '#ui/menu'
import { menuItemRow } from '#ui/shared/menu-item-row.js'
import { useToast } from '#ui/toast'
import { WithTooltip } from '#ui/tooltip'
import { UserBadge } from '#ui/user-badge'

import { messages } from './app-shell-user-menu.lang.js'
import styles from './styles.module.css'

type SessionUser =
  | { name?: string | null; email?: string | null; image?: string | null }
  | undefined

const UserHeader = ({ user }: { user: SessionUser }) => {
  if (!user?.name && !user?.email) return null
  return (
    <>
      <Menu.GroupLabel className={menuItemRow()}>
        <UserBadge
          user={user}
          fallbackLabel={user.email}
          secondary={user.name ? user.email : null}
        />
      </Menu.GroupLabel>
      <Menu.Separator />
    </>
  )
}

function useLogout() {
  const intl = useIntl()
  const toast = useToast()
  const authClient = useAuthClient()

  return useCallback(() => {
    const run = async () => {
      try {
        const { error } = await authClient.signOut()
        if (error) throw error
      } catch {
        toast.add({
          title: intl.formatMessage(messages.logoutFailed),
          type: 'error',
        })
      }
    }
    void run()
  }, [authClient, intl, toast])
}

export const AppShellUserMenu = () => {
  const intl = useIntl()
  const { data } = useSession()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const handleLogout = useLogout()
  const user = data?.user

  const openSettings = useCallback(() => setSettingsOpen(true), [])

  return (
    <>
      <Menu.Root>
        <WithTooltip
          label={intl.formatMessage(messages.accountMenu)}
          render={
            <Menu.Trigger
              className={styles['avatarTrigger']}
              aria-label={intl.formatMessage(messages.accountMenu)}
            >
              <Avatar
                src={user?.image ?? undefined}
                alt={user?.name || user?.email || ''}
                size="sm"
              />
            </Menu.Trigger>
          }
        />
        <Menu.Portal>
          <Menu.Positioner sideOffset={4} align="end">
            <Menu.Popup>
              <Menu.Group>
                <UserHeader user={user} />
                <Menu.Item onClick={openSettings}>
                  <FormattedMessage defaultMessage="Settings…" />
                </Menu.Item>
                <Menu.Item onClick={handleLogout}>
                  <FormattedMessage defaultMessage="Logout" />
                </Menu.Item>
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  )
}
