import type { ReactNode } from 'react'

import type { IntlShape, MessageDescriptor } from 'react-intl'

import { Pencil, Power, ScrollText, Trash2 } from 'lucide-react'

import type { RowAction } from '#ui/data-grid'

interface RowActionSpec<TRow> extends Omit<RowAction, 'label' | 'onSelect'> {
  label: MessageDescriptor
  onSelect: (row: TRow) => void
}

/** A row action with a fixed id, icon and tone; it is left out when the grid passes no handler. */
export function defineRowAction(
  id: string,
  icon: ReactNode,
  tone?: RowAction['tone'],
) {
  return <TRow,>(label: MessageDescriptor, onSelect?: (row: TRow) => void) =>
    onSelect && { id, label, icon, tone, onSelect }
}

export const editAction = defineRowAction('edit', <Pencil />)
export const activityAction = defineRowAction('activity', <ScrollText />)
export const deleteAction = defineRowAction('delete', <Trash2 />, 'destructive')

const toggleAction = defineRowAction('toggle', <Power />)

interface EnableMessages {
  actionEnable: MessageDescriptor
  actionDisable: MessageDescriptor
}

/** Disables an enabled row and enables a disabled one. */
export function enableAction<TRow>(
  enabled: boolean,
  messages: EnableMessages,
  onSelect?: (row: TRow) => void,
) {
  return toggleAction(
    enabled ? messages.actionDisable : messages.actionEnable,
    onSelect,
  )
}

/** Formats one row's kebab entries and binds them to the row; falsy entries are left out. */
export function formatRowActions<TRow>(
  row: TRow,
  intl: IntlShape,
  actions: ReadonlyArray<RowActionSpec<TRow> | false | null | undefined>,
) {
  return actions.flatMap((action) =>
    action
      ? [
          {
            ...action,
            label: intl.formatMessage(action.label),
            onSelect: () => action.onSelect(row),
          },
        ]
      : [],
  )
}
