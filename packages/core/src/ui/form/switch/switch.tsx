import { type ComponentProps, useId } from 'react'

import { Switch as BaseSwitch } from '@base-ui/react/switch'
import { cx } from 'cva'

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

  if (label) {
    return (
      <label className={cx(styles['wrapper'], className)}>
        <BaseSwitch.Root
          aria-labelledby={labelId}
          className={styles['root']}
          {...rest}
        >
          <BaseSwitch.Thumb className={styles['thumb']} />
        </BaseSwitch.Root>
        <span id={labelId} className={styles['labelText']}>
          {label}
        </span>
      </label>
    )
  }

  return (
    <div className={cx(styles['wrapper'], className)}>
      <BaseSwitch.Root className={styles['root']} {...rest}>
        <BaseSwitch.Thumb className={styles['thumb']} />
      </BaseSwitch.Root>
    </div>
  )
}
