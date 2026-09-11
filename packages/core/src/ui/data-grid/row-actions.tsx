'use client'

import type { MouseEvent, ReactNode } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { ColumnDef, RowData } from './table-features.js'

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

export const ACTIONS_COLUMN_ID = '__actions'
const ACTIONS_COLUMN_WIDTH = 56

// Named for assistive technology only; the column has no visible heading.
function ActionsColumnLabel() {
  const intl = useIntl()
  return <VisuallyHidden>{intl.formatMessage(messages.actions)}</VisuallyHidden>
}

/** A fixed trailing column whose cells render `RowActions`. */
export function createActionsColumn<TData extends RowData>(
  actions: (row: TData) => readonly RowAction[],
): ColumnDef<TData, unknown> {
  return {
    id: ACTIONS_COLUMN_ID,
    header: ActionsColumnLabel,
    size: ACTIONS_COLUMN_WIDTH,
    minSize: ACTIONS_COLUMN_WIDTH,
    maxSize: ACTIONS_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    cell: ({ row }) => <RowActions actions={actions(row.original)} />,
  }
}
