import { Switch as BaseSwitch } from '@base-ui/react/switch'
import clsx from 'clsx'
import { ComponentProps } from 'react'
import styles from './styles.module.css'

interface SwitchProps
  extends Omit<ComponentProps<typeof BaseSwitch.Root>, 'children'> {
  /** Label to display next to the switch */
  label?: string
}

export default function Switch({
  label,
  className,
  ...rest
}: SwitchProps) {
  return (
    <label className={clsx(styles.label, className)}>
      <BaseSwitch.Root className={styles.root} {...rest}>
        <BaseSwitch.Thumb className={styles.thumb} />
      </BaseSwitch.Root>
      {label && <span className={styles.labelText}>{label}</span>}
    </label>
  )
}

export { Switch }
