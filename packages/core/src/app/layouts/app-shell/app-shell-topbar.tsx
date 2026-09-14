'use client'

import { useCallback, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { AdminDialog } from '#app/admin'
import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { WorkspaceBreadcrumb } from '#app/breadcrumb'
import {
  LazyPreviewTopbarNav,
  LazyPreviewTopbarSelection,
} from '#app/routes/preview/lazy.js'
import { PreviewSlot } from '#app/routes/preview/preview-slot.jsx'
import { useOpenPreview } from '#app/routes/preview/use-open-preview.js'
import { useIsPreviewRoute } from '#app/routes/preview/use-preview-mode.js'
import { AssetGalleryDialog } from '#cms/assets/gallery'
import { PresenceAvatars } from '#editor/presence/presence-avatars.jsx'
import { PublishButton } from '#editor/publish'
import { Logo } from '#ui/layout/logo'
import { Menubar, type MenubarMenu } from '#ui/layout/menubar'
import { Topbar } from '#ui/layout/topbar'
import { Preview } from '#ui/preview'

import { AppShellSyncStatus } from './app-shell-sync-status.js'
import { messages } from './app-shell-topbar.lang.js'
import { AppShellUserMenu } from './app-shell-user-menu.js'

const noop = () => {}

export const AppShellTopbar = () => {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  const [galleryOpen, setGalleryOpen] = useState(false)
  const openGallery = useCallback(() => setGalleryOpen(true), [])
  const [adminOpen, setAdminOpen] = useState(false)
  const openAdmin = useCallback(() => setAdminOpen(true), [])
  const isPreview = useIsPreviewRoute()
  const openPreview = useOpenPreview()
  const handlePlay = useCallback(() => {
    openPreview?.()
  }, [openPreview])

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
            label: intl.formatMessage(messages.administration),
            onClick: openAdmin,
            disabled: !can('user_manage'),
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
    [intl, can, openGallery, openAdmin],
  )

  return (
    <>
      <Topbar
        menubar={
          <PreviewSlot
            active={isPreview}
            fallback={<Menubar menus={logoMenus} />}
            pending={<Preview.MenuSkeleton />}
          >
            <LazyPreviewTopbarNav />
          </PreviewSlot>
        }
        actions={
          <PreviewSlot
            active={isPreview}
            fallback={<WorkspaceBreadcrumb />}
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
      <AssetGalleryDialog
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        readOnly={!can('asset_write')}
      />
      <AdminDialog open={adminOpen} onOpenChange={setAdminOpen} />
    </>
  )
}
