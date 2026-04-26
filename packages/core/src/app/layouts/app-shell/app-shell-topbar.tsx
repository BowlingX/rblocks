'use client'

import { Menubar, type MenubarMenu } from '#ui/layout/menubar'
import { Topbar } from '#ui/layout/topbar'

import { AppShellUserMenu } from './app-shell-user-menu.js'
import styles from './styles.module.css'

const noop = () => {}

const logoMenus: MenubarMenu[] = [
  {
    label: 'Blocks',
    items: [
      { label: 'Settings', onClick: noop, disabled: true },
      { label: 'Keyboard shortcuts', onClick: noop, disabled: true },
      { label: 'About', onClick: noop, disabled: true },
    ],
  },
]

export const AppShellTopbar = () => {
  return (
    <Topbar
      menubar={<Menubar menus={logoMenus} />}
      actions={<span className={styles['breadcrumb']}>Empty workspace</span>}
      trailing={<AppShellUserMenu />}
    />
  )
}
