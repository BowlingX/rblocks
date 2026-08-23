'use client'

import {
  type PropsWithChildren,
  type ReactNode,
  Suspense,
  lazy,
  useCallback,
  useMemo,
  useState,
} from 'react'

import { useIntl } from 'react-intl'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { WorkspaceBreadcrumb } from '#app/breadcrumb'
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

const loadTopbarControls = () =>
  import('#app/routes/preview/preview-topbar-controls.jsx')

const PreviewTopbarNav = lazy(() =>
  loadTopbarControls().then((module) => ({ default: module.PreviewTopbarNav })),
)

const PreviewTopbarSelection = lazy(() =>
  loadTopbarControls().then((module) => ({
    default: module.PreviewTopbarSelection,
  })),
)

const noop = () => {}

function PreviewSlot({
  active,
  fallback,
  children,
}: PropsWithChildren<{ active: boolean; fallback: ReactNode }>) {
  if (!active) return fallback
  return <Suspense fallback={null}>{children}</Suspense>
}

export const AppShellTopbar = () => {
  const intl = useIntl()
  const { can } = useCurrentUserPermissions()
  const [galleryOpen, setGalleryOpen] = useState(false)
  const openGallery = useCallback(() => setGalleryOpen(true), [])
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
        menubar={
          <PreviewSlot
            active={isPreview}
            fallback={<Menubar menus={logoMenus} />}
          >
            <PreviewTopbarNav />
          </PreviewSlot>
        }
        actions={
          <PreviewSlot active={isPreview} fallback={<WorkspaceBreadcrumb />}>
            <PreviewTopbarSelection />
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
    </>
  )
}
