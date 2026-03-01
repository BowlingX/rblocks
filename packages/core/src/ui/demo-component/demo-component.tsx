import clsx from 'clsx'
import type { ComponentProps } from 'react'
import { mergeRefs } from '#utils/merge-refs'
import styles from './styles.module.css'

interface DemoComponentProps extends ComponentProps<'div'> {
  variant?: 'default' | 'accent'
}

function DemoComponent({
  variant = 'default',
  className,
  children,
  ref,
  ...props
}: DemoComponentProps) {
  const combinedRef = mergeRefs(ref)
  return (
    <div
      ref={combinedRef}
      className={clsx(styles.root, styles[variant], className)}
      {...props}
    >
      {children}
    </div>
  )
}

export { DemoComponent, type DemoComponentProps }
