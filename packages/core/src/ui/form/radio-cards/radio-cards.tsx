'use client'

import type { ReactNode } from 'react'

import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { cx } from 'cva'

import { Text } from '#ui/text'

import styles from './styles.module.css'

interface RadioCardOption<Value extends string> {
  readonly value: Value
  readonly label: ReactNode
  /** Decorative visual above the label; hidden from assistive technology. */
  readonly preview: ReactNode
}

export interface RadioCardsProps<Value extends string> extends Omit<
  RadioGroup.Props<Value>,
  'children'
> {
  options: readonly RadioCardOption<Value>[]
}

/**
 * A radio group rendered as selectable cards with a preview and a label.
 * Cards wrap at `--radio-cards-min-width` (default `8rem`).
 */
export function RadioCards<Value extends string>({
  options,
  className,
  ...rest
}: RadioCardsProps<Value>) {
  return (
    <RadioGroup<Value> className={cx(styles['root'], className)} {...rest}>
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className={styles['card']}
          render={<div />}
        >
          <div className={styles['preview']} aria-hidden>
            {option.preview}
          </div>
          <Text size="sm" className={styles['label']}>
            {option.label}
          </Text>
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
