'use client'

import { useCallback } from 'react'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { Avatar } from '#ui/layout/avatar'
import { Menu } from '#ui/menu'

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
  const { data } = useSession()
  const authClient = useAuthClient()
  const user = data?.user
  const email = userEmail(user)

  const handleLogout = useCallback(() => {
    void authClient.signOut()
  }, [authClient])

  return (
    <Menu.Root>
      <Menu.Trigger
        className={styles['avatarTrigger']}
        aria-label="Account menu"
      >
        <Avatar fallback={initialOf(user)} alt={email ?? ''} size="sm" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end">
          <Menu.Popup>
            <UserEmailHeader email={email} />
            <Menu.Item onClick={handleLogout}>Logout</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
