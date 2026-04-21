import type { ComponentProps } from 'react'

import { clsx } from 'clsx'
import { LoaderCircle } from 'lucide-react'

import styles from './styles.module.css'

type Size = 'sm' | 'md'

interface SpinnerProps extends Omit<ComponentProps<'output'>, 'children'> {
  /** @default 'sm' */
  size?: Size
}

export function Spinner({ size = 'sm', className, ...rest }: SpinnerProps) {
  return (
    <output
      aria-label="Loading"
      className={clsx(styles['root'], styles[size], className)}
      {...rest}
    >
      <LoaderCircle className={styles['icon']} />
    </output>
  )
}
