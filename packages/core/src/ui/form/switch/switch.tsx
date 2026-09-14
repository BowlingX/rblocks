import { type ComponentProps, useId } from 'react'

import { Switch as BaseSwitch } from '@base-ui/react/switch'
import { cx } from 'cva'

import { controlLabel, controlLabelText } from '#ui/form/control-label.js'
import { controlSurface } from '#ui/form/control-surface.js'

import styles from './styles.module.css'

interface SwitchProps extends Omit<
  ComponentProps<typeof BaseSwitch.Root>,
  'children' | 'className'
> {
  /** Label to display next to the switch, use if not within `Field` */
  className?: string
  label?: string
}

export function Switch({ label, className, ...rest }: SwitchProps) {
  const labelId = useId()
  const root = cx(controlSurface(), styles['root'])

  if (label) {
    return (
      <label className={controlLabel({ class: className })}>
        <BaseSwitch.Root aria-labelledby={labelId} className={root} {...rest}>
          <BaseSwitch.Thumb className={styles['thumb']} />
        </BaseSwitch.Root>
        <span id={labelId} className={controlLabelText()}>
          {label}
        </span>
      </label>
    )
  }

  return (
    <div className={controlLabel({ class: className })}>
      <BaseSwitch.Root className={root} {...rest}>
        <BaseSwitch.Thumb className={styles['thumb']} />
      </BaseSwitch.Root>
    </div>
  )
}
