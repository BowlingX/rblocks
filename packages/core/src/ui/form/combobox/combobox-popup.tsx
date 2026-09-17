'use client'

import type { ReactNode, RefObject } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { cx } from 'cva'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import {
  listboxGroupLabel,
  listboxIcon,
  listboxItem,
} from '#ui/form/listbox-item.js'
import {
  popupList,
  popupPositioner,
  popupSurface,
} from '#ui/form/popup-surface.js'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { usePortalContainer } from '#ui/theme'

import type { ComboboxOption } from './types.js'

import { messages } from './combobox.lang.js'
import { OptionItem } from './option-item.js'
import { type BaseUIGroup, isCreatableEntry } from './option-utils.js'
import styles from './styles.module.css'

function itemKey(item: ComboboxOption<unknown>) {
  const key = String(item.value)
  return isCreatableEntry(item) ? `create:${key}` : key
}

function ListItem({ item }: { item: ComboboxOption<unknown> }) {
  const intl = useIntl()
  if (!isCreatableEntry(item)) return <OptionItem item={item} />
  return (
    <BaseCombobox.Item
      className={cx(
        menuItemHighlight(),
        listboxItem(),
        styles['itemWithStartContent'],
      )}
      value={item.value}
    >
      <Plus className={listboxIcon()} />
      <span className={styles['itemText']}>
        {intl.formatMessage(messages.createOption, { value: item.label })}
      </span>
    </BaseCombobox.Item>
  )
}

function GroupItems({ group }: { group: BaseUIGroup<unknown> }) {
  return (
    <BaseCombobox.Group items={group.items}>
      {group.value && (
        <BaseCombobox.GroupLabel className={listboxGroupLabel()}>
          {group.value}
        </BaseCombobox.GroupLabel>
      )}
      <BaseCombobox.Collection>
        {(item: ComboboxOption<unknown>) => (
          <OptionItem item={item} key={String(item.value)} />
        )}
      </BaseCombobox.Collection>
    </BaseCombobox.Group>
  )
}

function usePopupMessages(statusMessage: ReactNode, emptyMessage: ReactNode) {
  const intl = useIntl()
  if (statusMessage) return { empty: null, hideWhenEmpty: false }
  const empty =
    emptyMessage === undefined
      ? intl.formatMessage(messages.noResults)
      : emptyMessage
  return { empty, hideWhenEmpty: empty === null }
}

interface ComboboxPopupProps {
  anchor: RefObject<HTMLDivElement | null>
  statusMessage?: ReactNode
  emptyMessage?: ReactNode
  loading: boolean
  grouped: boolean
  instant: boolean
}

export function ComboboxPopup({
  anchor,
  statusMessage,
  emptyMessage,
  loading,
  grouped,
  instant,
}: ComboboxPopupProps) {
  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const { empty, hideWhenEmpty } = usePopupMessages(statusMessage, emptyMessage)
  return (
    <BaseCombobox.Portal container={portalContainer}>
      <BaseCombobox.Positioner
        className={popupPositioner()}
        sideOffset={8}
        align="start"
        anchor={anchor}
      >
        <BaseCombobox.Popup
          className={popupSurface({ list: true, class: styles['popup'] })}
          data-instant={instant || undefined}
          data-hide-when-empty={hideWhenEmpty || undefined}
        >
          <BaseCombobox.Status className={styles['status']}>
            {statusMessage}
          </BaseCombobox.Status>
          {empty !== null && (
            <BaseCombobox.Empty className={styles['empty']}>
              {empty}
            </BaseCombobox.Empty>
          )}
          <BaseCombobox.List
            className={popupList({ class: styles['list'] })}
            aria-label={intl.formatMessage(messages.options)}
            aria-busy={loading || undefined}
            data-loading={loading || undefined}
          >
            {grouped
              ? (group: BaseUIGroup<unknown>) => (
                  <GroupItems key={group.value} group={group} />
                )
              : (item: ComboboxOption<unknown>) => (
                  <ListItem key={itemKey(item)} item={item} />
                )}
          </BaseCombobox.List>
        </BaseCombobox.Popup>
      </BaseCombobox.Positioner>
    </BaseCombobox.Portal>
  )
}
