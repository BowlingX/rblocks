import { type ComponentProps, useId } from 'react'

import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import { cva, cx, type VariantProps } from 'cva'
import { Check, Minus } from 'lucide-react'

import { controlLabel, controlLabelText } from '#ui/form/control-label.js'
import { controlSurface } from '#ui/form/control-surface.js'

import styles from './styles.module.css'

const checkbox = cva({
  base: cx(controlSurface(), styles['root']),
  variants: {
    size: {
      sm: styles['sm'],
      md: styles['md'],
    },
  },
  defaultVariants: {
    size: 'md',
  },
})

type CheckboxVariants = VariantProps<typeof checkbox>

interface CheckboxProps
  extends
    Omit<ComponentProps<typeof BaseCheckbox.Root>, 'children' | 'className'>,
    CheckboxVariants {
  /** Label to display next to the checkbox, use if not within `Field` */
  label?: string
  className?: string
}

export function Checkbox({
  label,
  className,
  size,
  indeterminate,
  ...rest
}: CheckboxProps) {
  const labelId = useId()

  const indicator = (
    <BaseCheckbox.Indicator className={styles['indicator']}>
      {indeterminate ? (
        <Minus className={styles['icon']} />
      ) : (
        <Check className={styles['icon']} />
      )}
    </BaseCheckbox.Indicator>
  )

  if (label) {
    return (
      <label className={controlLabel({ class: className })}>
        <BaseCheckbox.Root
          aria-labelledby={labelId}
          className={checkbox({ size })}
          indeterminate={indeterminate}
          {...rest}
        >
          {indicator}
        </BaseCheckbox.Root>
        <span id={labelId} className={controlLabelText()}>
          {label}
        </span>
      </label>
    )
  }

  return (
    <div className={controlLabel({ class: className })}>
      <BaseCheckbox.Root
        className={checkbox({ size })}
        indeterminate={indeterminate}
        {...rest}
      >
        {indicator}
      </BaseCheckbox.Root>
    </div>
  )
}

export type { CheckboxProps }
