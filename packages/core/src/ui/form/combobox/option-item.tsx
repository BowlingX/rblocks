import type { ReactNode } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { cx } from 'cva'
import { Check } from 'lucide-react'

import { listboxIcon, listboxItem } from '#ui/form/listbox-item.js'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'

import type { ComboboxOption } from './types.js'

import styles from './styles.module.css'

interface OptionItemProps<Value> {
  item: ComboboxOption<Value>
  startContent?: ReactNode
  indicatorPosition?: 'start' | 'end'
  className?: string
}

export function OptionItem<Value>({
  item,
  startContent,
  indicatorPosition = 'start',
  className,
}: OptionItemProps<Value>) {
  const indicator = (
    <BaseCombobox.ItemIndicator className={styles['itemIndicator']}>
      <Check className={listboxIcon()} />
    </BaseCombobox.ItemIndicator>
  )

  return (
    <BaseCombobox.Item
      className={cx(
        menuItemHighlight(),
        listboxItem(),
        startContent && styles['itemWithStartContent'],
        indicatorPosition === 'end' && styles['itemIndicatorEnd'],
        className,
      )}
      value={item.value}
      disabled={item.disabled}
    >
      {indicatorPosition === 'start' && indicator}
      {startContent}
      <span className={styles['itemText']}>{item.label}</span>
      {indicatorPosition === 'end' && indicator}
    </BaseCombobox.Item>
  )
}
