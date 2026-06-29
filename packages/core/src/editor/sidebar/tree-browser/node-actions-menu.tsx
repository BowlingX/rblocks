'use client'

import { type ReactNode } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'

import { messages } from './tree-browser.lang.js'

/** Row actions menu shell — trigger + popup; callers supply `Menu.Item`s. */
export function NodeActionsMenu({ children }: { children: ReactNode }) {
  const intl = useIntl()
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <IconButton
            variant="ghost"
            size="sm"
            aria-label={intl.formatMessage(messages.nodeActions)}
          />
        }
      >
        <Ellipsis size={14} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
