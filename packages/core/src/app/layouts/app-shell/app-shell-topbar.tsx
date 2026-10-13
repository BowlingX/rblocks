'use client'

import { useCallback, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { AdminDialog } from '#app/admin'
import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import {
  LazyPreviewTopbarNav,
  LazyPreviewTopbarSelection,
} from '#app/routes/preview/lazy.js'
import { PreviewSlot } from '#app/routes/preview/preview-slot.jsx'
import { useOpenPreview } from '#app/routes/preview/use-open-preview.js'
import { useIsPreviewRoute } from '#app/routes/preview/use-preview-mode.js'
import { ShortcutsDialog } from '#app/shortcuts'
import { AssetGalleryDialog } from '#cms/assets/gallery'
import { PresenceAvatars } from '#editor/presence/presence-avatars.jsx'
import { PublishButton } from '#editor/publish'
import { Logo } from '#ui/layout/logo'
import { Menubar, type MenubarMenu } from '#ui/layout/menubar'
import { Topbar } from '#ui/layout/topbar'
import { Preview } from '#ui/preview'
import { shortcuts, useShortcut } from '#ui/shortcuts'

import { AppShellAreaNav, AppShellBreadcrumb } from './app-shell-area-nav.js'
import { AppShellSyncStatus } from './app-shell-sync-status.js'
import { messages } from './app-shell-topbar.lang.js'
import { AppShellUserMenu } from './app-shell-user-menu.js'

function useOpenFlag() {
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  return [{ open, onOpenChange: setOpen }, show] as const
}

function useMainMenu(isPreview: boolean) {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  const [gallery, openGallery] = useOpenFlag()
  const [admin, openAdmin] = useOpenFlag()
  const [shortcutsDialog, openShortcuts] = useOpenFlag()
  useShortcut(shortcuts.showShortcuts, openShortcuts, { enabled: !isPreview })

  const menus = useMemo<MenubarMenu[]>(
    () => [
      {
        label: intl.formatMessage(messages.mainMenu),
        trigger: <Logo size={20} />,
        items: [
          {
            label: intl.formatMessage(messages.assets),
            onClick: openGallery,
            disabled: !can('asset_read'),
          },
          {
            label: intl.formatMessage(messages.administration),
            onClick: openAdmin,
            disabled: !can('user_manage'),
          },
          {
            label: intl.formatMessage(messages.keyboardShortcuts),
            shortcut: shortcuts.showShortcuts.keys,
            onClick: openShortcuts,
          },
          { label: intl.formatMessage(messages.about), disabled: true },
        ],
      },
    ],
    [intl, can, openGallery, openAdmin, openShortcuts],
  )

  return { can, menus, gallery, admin, shortcutsDialog }
}

export const AppShellTopbar = () => {
  const isPreview = useIsPreviewRoute()
  const { can, menus, gallery, admin, shortcutsDialog } = useMainMenu(isPreview)
  const openPreview = useOpenPreview()
  const handlePlay = useCallback(() => {
    openPreview?.()
  }, [openPreview])

  return (
    <>
      <Topbar
        menubar={
          <PreviewSlot
            active={isPreview}
            fallback={
              <>
                <Menubar menus={menus} />
                <AppShellAreaNav />
              </>
            }
            pending={<Preview.MenuSkeleton />}
          >
            <LazyPreviewTopbarNav />
          </PreviewSlot>
        }
        actions={
          <PreviewSlot
            active={isPreview}
            fallback={<AppShellBreadcrumb />}
            pending={<Preview.MenuSkeleton controls={4} />}
          >
            <LazyPreviewTopbarSelection />
          </PreviewSlot>
        }
        trailing={
          <>
            <PresenceAvatars />
            <AppShellSyncStatus />
            {!isPreview && openPreview && (
              <Preview.PlayButton onClick={handlePlay} />
            )}
            <PublishButton
              disabled={!can('publish_read')}
              readOnly={!can('document_publish')}
            />
            <AppShellUserMenu />
          </>
        }
      />
      <AssetGalleryDialog {...gallery} readOnly={!can('asset_write')} />
      <AdminDialog {...admin} />
      <ShortcutsDialog {...shortcutsDialog} />
    </>
  )
}
