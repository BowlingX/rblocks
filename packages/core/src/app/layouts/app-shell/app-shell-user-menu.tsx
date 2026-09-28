'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { SettingsDialog } from '#app/settings'
import { Avatar } from '#ui/avatar'
import { Menu } from '#ui/menu'
import { useToast } from '#ui/toast'
import { WithTooltip } from '#ui/tooltip'

import { messages } from './app-shell-user-menu.lang.js'
import styles from './styles.module.css'

type SessionUser = { name?: string | null; email?: string | null } | undefined

const userName = (user: SessionUser) => user?.name ?? null
const userEmail = (user: SessionUser) => user?.email ?? null
const userText = (user: SessionUser) => userName(user) ?? userEmail(user) ?? ''

const initialOf = (user: SessionUser) => {
  const text = userText(user)
  return text.charAt(0).toUpperCase() || '?'
}

const UserEmailHeader = ({ email }: { email: string | null }) => {
  if (!email) return null
  return (
    <>
      <Menu.Item disabled>{email}</Menu.Item>
      <Menu.Separator />
    </>
  )
}

export const AppShellUserMenu = () => {
  const intl = useIntl()
  const toast = useToast()
  const { data } = useSession()
  const authClient = useAuthClient()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const user = data?.user
  const email = userEmail(user)

  const handleLogout = useCallback(() => {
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
              <Avatar fallback={initialOf(user)} alt={email ?? ''} size="sm" />
            </Menu.Trigger>
          }
        />
        <Menu.Portal>
          <Menu.Positioner sideOffset={4} align="end">
            <Menu.Popup>
              <UserEmailHeader email={email} />
              <Menu.Item onClick={openSettings}>
                <FormattedMessage defaultMessage="Settings…" />
              </Menu.Item>
              <Menu.Item onClick={handleLogout}>
                <FormattedMessage defaultMessage="Logout" />
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  )
}
