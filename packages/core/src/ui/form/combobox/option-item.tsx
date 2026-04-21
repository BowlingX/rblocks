import type { ReactNode } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { clsx } from 'clsx'
import { Check } from 'lucide-react'

import styles from './styles.module.css'

interface OptionItemProps<Value> {
  item: { value: Value; label: string; disabled?: boolean }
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
      <Check className={styles['iconSmall']} />
    </BaseCombobox.ItemIndicator>
  )

  return (
    <BaseCombobox.Item
      className={clsx(
        styles['item'],
        startContent && styles['itemWithStartContent'],
        indicatorPosition === 'end' && styles['itemIndicatorEnd'],
        className,
      )}
      value={item}
      disabled={item.disabled}
    >
      {indicatorPosition === 'start' && indicator}
      {startContent}
      <span className={styles['itemText']}>{item.label}</span>
      {indicatorPosition === 'end' && indicator}
    </BaseCombobox.Item>
  )
}
