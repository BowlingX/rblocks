'use client'

import type { ReactNode } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Menu } from '#ui/menu'

import { messages } from './row-actions.lang.js'

export interface RowAction {
  id: string
  label: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'destructive'
  disabled?: boolean
  onSelect: () => void
}

interface RowActionsProps {
  actions: readonly RowAction[]
}

/** Kebab menu for the actions of one data-grid row. */
export function RowActions({ actions }: RowActionsProps) {
  const intl = useIntl()
  if (actions.length === 0) return null
  return (
    <Menu.Root>
      <Menu.IconTrigger
        variant="ghost"
        size="sm"
        label={intl.formatMessage(messages.actions)}
      >
        <Ellipsis />
      </Menu.IconTrigger>
      <Menu.Portal>
        <Menu.Positioner align="end">
          <Menu.Popup>
            {actions.map((action) => (
              <Menu.Item
                key={action.id}
                icon={action.icon}
                tone={action.tone}
                disabled={action.disabled}
                onClick={action.onSelect}
              >
                {action.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
