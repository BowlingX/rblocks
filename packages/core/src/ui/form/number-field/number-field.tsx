import type { ComponentProps, Ref } from 'react'

import { NumberField as BaseNumberField } from '@base-ui/react/number-field'
import { cx } from 'cva'
import { ChevronDown, ChevronUp } from 'lucide-react'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'

import styles from './styles.module.css'

export interface NumberFieldProps extends Omit<
  ComponentProps<typeof BaseNumberField.Root>,
  'children'
> {
  /** Placeholder text for the input */
  placeholder?: string
  /** Whether to show increment/decrement buttons */
  showButtons?: boolean
  ref?: Ref<HTMLInputElement>
}

function NumberField({
  placeholder,
  showButtons = true,
  allowWheelScrub = true,
  className,
  ref,
  ...rest
}: NumberFieldProps) {
  return (
    <BaseNumberField.Root
      allowWheelScrub={allowWheelScrub}
      className={cx(styles['root'], className)}
      {...rest}
    >
      <BaseNumberField.Group
        className={fieldSurface({ class: styles['group'] })}
      >
        <BaseNumberField.Input
          ref={ref}
          className={fieldText({ class: styles['input'] })}
          placeholder={placeholder}
        />
        {showButtons && (
          <div className={styles['buttons']}>
            <BaseNumberField.Increment className={styles['button']}>
              <ChevronUp className={styles['icon']} />
            </BaseNumberField.Increment>
            <BaseNumberField.Decrement className={styles['button']}>
              <ChevronDown className={styles['icon']} />
            </BaseNumberField.Decrement>
          </div>
        )}
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  )
}

export { NumberField }
