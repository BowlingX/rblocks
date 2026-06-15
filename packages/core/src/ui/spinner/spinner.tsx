import type { ComponentProps } from 'react'

import { cva, cx, type VariantProps } from 'cva'
import { LoaderCircle } from 'lucide-react'
import { useIntl } from 'react-intl'

import { messages } from './spinner.lang.js'
import styles from './styles.module.css'

const spinner = cva({
  base: styles['root'],
  variants: {
    size: {
      sm: styles['sm'],
      md: styles['md'],
    },
  },
  defaultVariants: { size: 'sm' },
})

type SpinnerVariants = VariantProps<typeof spinner>

interface SpinnerProps
  extends Omit<ComponentProps<'output'>, 'children'>, SpinnerVariants {}

export function Spinner({ size, className, ...rest }: SpinnerProps) {
  const intl = useIntl()
  return (
    <output
      aria-label={intl.formatMessage(messages.loading)}
      className={cx(spinner({ size }), className)}
      {...rest}
    >
      <LoaderCircle className={styles['icon']} />
    </output>
  )
}
