'use client'

import { ExternalLink, FilePenLine, Globe } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { Menu } from '#ui/menu'

import { messages } from './preview.lang.js'

export interface SitePreviewMenuProps {
  disabled?: boolean
  onOpenDraft: () => void
  onOpenLive: () => void
}

/** The Open draft and Open live items, for menus that list them inline. */
export function SitePreviewMenuItems({
  onOpenDraft,
  onOpenLive,
}: Omit<SitePreviewMenuProps, 'disabled'>) {
  return (
    <>
      <Menu.Item icon={<FilePenLine />} onClick={onOpenDraft}>
        <FormattedMessage defaultMessage="Open draft" />
      </Menu.Item>
      <Menu.Item icon={<Globe />} onClick={onOpenLive}>
        <FormattedMessage defaultMessage="Open live" />
      </Menu.Item>
    </>
  )
}

/** Launch the site's saved draft or published page in a new tab. */
export function SitePreviewMenu({
  disabled,
  onOpenDraft,
  onOpenLive,
  submenu = false,
}: SitePreviewMenuProps & { submenu?: boolean }) {
  const intl = useIntl()
  const items = (
    <SitePreviewMenuItems onOpenDraft={onOpenDraft} onOpenLive={onOpenLive} />
  )
  if (submenu)
    return (
      <Menu.Submenu
        label={intl.formatMessage(messages.play)}
        icon={<ExternalLink />}
        disabled={disabled}
      >
        {items}
      </Menu.Submenu>
    )
  return (
    <Menu.Root>
      <Menu.IconTrigger
        disabled={disabled}
        label={intl.formatMessage({ defaultMessage: 'Open site preview' })}
      >
        <ExternalLink />
      </Menu.IconTrigger>
      <Menu.Portal>
        <Menu.Positioner align="end">
          <Menu.Popup>{items}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
