import type { ComponentProps, Ref } from 'react'

import { cx } from 'cva'

import { Button } from '#ui/button/button.jsx'

import styles from './styles.module.css'

interface IconButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'startIcon'
> {
  'aria-label': string
  ref?: Ref<HTMLButtonElement>
}

/**
 * Icon-only button component.
 * Wrapper around Button with square sizing and required aria-label.
 *
 */
function IconButton({
  variant = 'ghost',
  size = 'sm',
  className,
  children,
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <Button
      ref={ref}
      variant={variant}
      size={size}
      className={cx(styles['root'], size && styles[size], className)}
      startIcon={children}
      {...rest}
    />
  )
}

export { IconButton }
