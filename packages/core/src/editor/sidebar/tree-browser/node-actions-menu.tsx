'use client'

import { type ReactNode } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Menu } from '#ui/menu'

import { messages } from './tree-browser.lang.js'

/** Row actions menu shell, a trigger and its popup; callers supply `Menu.Item`s. */
export function NodeActionsMenu({ children }: { children: ReactNode }) {
  const intl = useIntl()
  return (
    <Menu.IconMenu
      variant="ghost"
      size="sm"
      label={intl.formatMessage(messages.nodeActions)}
      icon={<Ellipsis size={14} />}
    >
      {children}
    </Menu.IconMenu>
  )
}
