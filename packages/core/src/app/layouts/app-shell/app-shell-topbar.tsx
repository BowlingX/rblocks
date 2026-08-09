'use client'

import { useCallback, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { WorkspaceBreadcrumb } from '#app/breadcrumb'
import { AssetGalleryDialog } from '#cms/assets/gallery'
import { PresenceAvatars } from '#editor/presence/presence-avatars.jsx'
import { PublishButton } from '#editor/publish'
import { Logo } from '#ui/layout/logo'
import { Menubar, type MenubarMenu } from '#ui/layout/menubar'
import { Topbar } from '#ui/layout/topbar'

import { AppShellSyncStatus } from './app-shell-sync-status.js'
import { messages } from './app-shell-topbar.lang.js'
import { AppShellUserMenu } from './app-shell-user-menu.js'

const noop = () => {}

export const AppShellTopbar = () => {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  const [galleryOpen, setGalleryOpen] = useState(false)
  const openGallery = useCallback(() => setGalleryOpen(true), [])

  const logoMenus = useMemo<MenubarMenu[]>(
    () => [
      {
        label: 'rblocks',
        trigger: <Logo size={20} />,
        items: [
          {
            label: intl.formatMessage(messages.assets),
            onClick: openGallery,
            disabled: !can('asset_read'),
          },
          {
            label: intl.formatMessage(messages.settings),
            onClick: noop,
            disabled: true,
          },
          {
            label: intl.formatMessage(messages.keyboardShortcuts),
            onClick: noop,
            disabled: true,
          },
          {
            label: intl.formatMessage(messages.about),
            onClick: noop,
            disabled: true,
          },
        ],
      },
    ],
    [intl, can, openGallery],
  )

  return (
    <>
      <Topbar
        menubar={<Menubar menus={logoMenus} />}
        actions={<WorkspaceBreadcrumb />}
        trailing={
          <>
            <PresenceAvatars />
            <AppShellSyncStatus />
            <PublishButton
              disabled={!can('publish_read')}
              readOnly={!can('document_publish')}
            />
            <AppShellUserMenu />
          </>
        }
      />
      <AssetGalleryDialog
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        readOnly={!can('asset_write')}
      />
    </>
  )
}
