import type { ComponentProps, ReactNode, Ref } from 'react'

import { NumberField as BaseNumberField } from '@base-ui/react/number-field'
import { cx } from 'cva'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useIntl } from 'react-intl'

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
  /** Short unit suffix rendered at the end of the field (e.g. "W", "px") */
  unit?: ReactNode
  /** Controls at the end of the field, inside its border */
  endContent?: ReactNode
  /** Pass-through props for the inner input element */
  inputProps?: Omit<ComponentProps<typeof BaseNumberField.Input>, 'ref'>
  ref?: Ref<HTMLInputElement>
}

/** Formats and parses in the react-intl locale unless `locale` is given. */
function NumberField({
  placeholder,
  showButtons = true,
  allowWheelScrub = true,
  locale,
  unit,
  endContent,
  inputProps,
  className,
  ref,
  ...rest
}: NumberFieldProps) {
  const intl = useIntl()
  return (
    <BaseNumberField.Root
      allowWheelScrub={allowWheelScrub}
      locale={locale ?? intl.locale}
      className={cx(styles['root'], className)}
      {...rest}
    >
      <BaseNumberField.Group
        className={fieldSurface({ class: styles['group'] })}
      >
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
        <BaseNumberField.Input
          ref={ref}
          className={fieldText({ class: styles['input'] })}
          placeholder={placeholder}
          {...inputProps}
        />
        {unit != null && (
          <span aria-hidden="true" className={styles['unit']}>
            {unit}
          </span>
        )}
        {endContent}
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  )
}

export { NumberField }
