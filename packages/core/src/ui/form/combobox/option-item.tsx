import type { ReactNode } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { cx } from 'cva'
import { Check } from 'lucide-react'

import {
  listboxDescription,
  listboxIcon,
  listboxItem,
} from '#ui/form/listbox-item.js'
import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'

import type { ComboboxOption } from './types.js'

import styles from './styles.module.css'

interface OptionItemProps<Value> {
  item: ComboboxOption<Value>
  startContent?: ReactNode
  indicatorPosition?: 'start' | 'end'
  className?: string
}

/** An option thumbnail; decorative, so it carries no alt text. */
export function OptionImage({
  src,
  className,
}: {
  src: string
  className?: string
}) {
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={cx(styles['itemImage'], className)}
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  )
}

function itemMedia<Value>(
  item: ComboboxOption<Value>,
  startContent: ReactNode,
) {
  if (startContent) return startContent
  return item.image ? <OptionImage src={item.image} /> : null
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
  const media = itemMedia(item, startContent)

  return (
    <BaseCombobox.Item
      className={cx(
        menuItemHighlight(),
        listboxItem(),
        styles['option'],
        indicatorPosition === 'end' && styles['itemIndicatorEnd'],
        className,
      )}
      value={item.value}
      disabled={item.disabled}
    >
      {indicatorPosition === 'start' && indicator}
      {media && <span className={styles['itemMedia']}>{media}</span>}
      <span className={styles['itemBody']}>
        <span>{item.label}</span>
        {item.description != null && (
          <span className={listboxDescription()}>{item.description}</span>
        )}
      </span>
      {indicatorPosition === 'end' && indicator}
    </BaseCombobox.Item>
  )
}
