import type { ComponentProps, Ref } from 'react'

import { clsx } from 'clsx'

import { Button } from '#ui/button/button.jsx'

import styles from './styles.module.css'

export interface IconButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'startIcon' | 'endIcon'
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
      className={clsx(styles['root'], styles[size], className)}
      startIcon={children}
      {...rest}
    />
  )
}

export { IconButton }
