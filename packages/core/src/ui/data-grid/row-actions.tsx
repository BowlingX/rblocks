'use client'

import type { MouseEvent, ReactNode } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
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

const stop = (event: MouseEvent) => event.stopPropagation()

/** Kebab menu for the actions of one data-grid row; opening it never activates the row. */
export function RowActions({ actions }: RowActionsProps) {
  const intl = useIntl()
  if (actions.length === 0) return null
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <IconButton
            variant="ghost"
            size="sm"
            aria-label={intl.formatMessage(messages.actions)}
            onClick={stop}
          >
            <Ellipsis />
          </IconButton>
        }
      />
      <Menu.Portal>
        <Menu.Positioner align="end">
          <Menu.Popup onClick={stop}>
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
